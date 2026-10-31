import { Router, type Request } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { assertRecordAccess, requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { cacheService } from '../services/cache.service.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/http-error.js';

// Mounted inside the authenticated recruitment router.
const router = Router();
const uuid = z.string().uuid();
const statusSchema = z.object({ status: z.enum(['active', 'closed']) }).strict();
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, 'Use a valid YYYY-MM-DD date').nullable().optional();
const jobFieldsSchema = z.object({
  title: z.string().trim().min(1).max(500), department: z.string().trim().max(500).nullable().optional(),
  branch_id: uuid.nullable().optional(), description: z.string().max(20000).nullable().optional(),
  location: z.string().trim().max(500).nullable().optional(),
  salary_min: z.number().finite().min(0).max(9999999999.99).nullable().optional(),
  salary_max: z.number().finite().min(0).max(9999999999.99).nullable().optional(),
  type: z.string().trim().max(100).nullable().optional(), closing_date: dateOnly,
}).strict();
const jobSchema = jobFieldsSchema.refine((value) => value.salary_min == null || value.salary_max == null || value.salary_min <= value.salary_max, {
  message: 'Minimum salary cannot exceed maximum salary', path: ['salary_max'],
});
const jobPatchSchema = jobFieldsSchema.partial()
  .refine((value) => Object.keys(value).length > 0, 'Provide a job field to update')
  .refine((value) => value.salary_min == null || value.salary_max == null || value.salary_min <= value.salary_max, {
    message: 'Minimum salary cannot exceed maximum salary', path: ['salary_max'],
  });

function getId(req: Request) {
  const parsed = uuid.safeParse(req.params.id);
  if (!parsed.success) throw new ValidationError('Invalid job posting ID');
  return parsed.data;
}

function audit(req: Request, id: string, action: string, description: string, branchId: string | null) {
  return {
    module: 'hire', entity_type: 'job_posting', entity_id: id, action, description, branch_id: branchId,
    actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff',
  };
}

function auditWithMetadata(req: Request, id: string, description: string, branchId: string | null, metadata: object) {
  return { ...audit(req, id, 'created', description, branchId), metadata };
}

function jobData(input: Partial<z.infer<typeof jobSchema>>) {
  return {
    title: input.title, department: input.department, branch_id: input.branch_id,
    description: input.description, location: input.location, salary_min: input.salary_min,
    salary_max: input.salary_max, type: input.type,
    closing_date: input.closing_date ? new Date(`${input.closing_date}T00:00:00.000Z`) : input.closing_date,
  };
}

router.get('/jobs', async (req, res, next) => {
  try {
    const query = z.object({ branchId: uuid.optional(), status: z.enum(['active', 'closed']).optional() }).strict().safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid job query', query.error.flatten());
    const access = await requireModuleAccess(req, 'hire');
    if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
    const branchId = query.data.branchId || (access.global ? null : access.branchId);
    const rows = await prisma.job_postings.findMany({
      where: { deleted_at: null, ...(branchId ? { branch_id: branchId } : {}), ...(query.data.status ? { status: query.data.status } : {}) },
      include: { branches: { select: { id: true, name: true } } },
      orderBy: { posted_at: 'desc' },
    });
    return res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.post('/jobs', async (req, res, next) => {
  try {
    const parsed = jobSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid job posting', parsed.error.flatten());
    const key = uuid.safeParse(req.get('Idempotency-Key'));
    if (!key.success) throw new ValidationError('Provide a UUID Idempotency-Key header');
    const access = await requireModuleAccess(req, 'hire');
    const input = parsed.data;
    const branchId = input.branch_id ?? null;
    assertRecordAccess(access, { branchId }, { allowOwn: false });
    if (branchId && !await prisma.branches.findFirst({ where: { id: branchId, deleted_at: null }, select: { id: true } })) {
      throw new ValidationError('Branch not found');
    }

    const digest = createHash('sha256').update(`${req.user!.id}:job:${key.data.toLowerCase()}`).digest('hex');
    const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
    const requestHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
      const existing = await tx.job_postings.findUnique({ where: { id }, select: { id: true, branch_id: true, deleted_at: true } });
      const entry = await tx.audit_logs.findFirst({ where: { entity_type: 'job_posting', entity_id: id, action: 'created' }, select: { metadata: true } });
      if (existing) {
        const metadata = entry?.metadata;
        if (existing.deleted_at || existing.branch_id !== branchId || !metadata || typeof metadata !== 'object' || Array.isArray(metadata) || metadata.request_hash !== requestHash || metadata.actor_id !== req.user!.id) {
          throw new ConflictError('This Idempotency-Key was already used for another job request');
        }
        return { id, created: false };
      }
      if (entry) throw new ConflictError('The job posting registered with this key was removed; use a new request');
      await tx.job_postings.create({ data: { ...jobData(input), id, title: input.title, branch_id: branchId, status: 'active' } });
      await tx.audit_logs.create({ data: auditWithMetadata(req, id, 'Created job posting', branchId, { request_hash: requestHash, actor_id: req.user!.id }) });
      return { id, created: true };
    }, { timeout: 10000 });
    cacheService.invalidatePrefix('http:');
    return res.status(result.created ? 201 : 200).json({ success: true, data: result });
  } catch (error) { next(error); }
});

router.patch('/jobs/:id', async (req, res, next) => {
  try {
    const id = getId(req);
    const parsed = jobPatchSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid job posting update', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'hire');
    const current = await prisma.job_postings.findFirst({ where: { id, deleted_at: null }, select: { branch_id: true, salary_min: true, salary_max: true } });
    if (!current) throw new NotFoundError('Job posting not found');
    assertRecordAccess(access, { branchId: current.branch_id }, { allowOwn: false });
    const input = parsed.data;
    const nextMin = input.salary_min === undefined ? (current.salary_min == null ? null : Number(current.salary_min)) : input.salary_min;
    const nextMax = input.salary_max === undefined ? (current.salary_max == null ? null : Number(current.salary_max)) : input.salary_max;
    if (nextMin !== null && nextMax !== null && nextMin > nextMax) {
      throw new ValidationError('Minimum salary cannot exceed maximum salary');
    }
    const targetBranch = input.branch_id === undefined ? current.branch_id : input.branch_id;
    assertRecordAccess(access, { branchId: targetBranch }, { allowOwn: false });
    if (targetBranch && targetBranch !== current.branch_id && !await prisma.branches.findFirst({ where: { id: targetBranch, deleted_at: null }, select: { id: true } })) {
      throw new ValidationError('Branch not found');
    }

    await prisma.$transaction(async (tx) => {
      const result = await tx.job_postings.updateMany({
        where: { id, deleted_at: null, branch_id: current.branch_id },
        data: { ...jobData(input), branch_id: targetBranch },
      });
      if (!result.count) throw new NotFoundError('Job posting not found');
      await tx.audit_logs.create({ data: audit(req, id, 'updated', 'Updated job posting', targetBranch) });
    });
    cacheService.invalidatePrefix('http:');
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

router.patch('/jobs/:id/status', async (req, res, next) => {
  try {
    const id = getId(req);
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid job status', parsed.error.flatten());
    const access = await requireModuleAccess(req, 'hire');
    const current = await prisma.job_postings.findFirst({
      where: { id, deleted_at: null }, select: { id: true, branch_id: true },
    });
    if (!current) throw new NotFoundError('Job posting not found');
    assertRecordAccess(access, { branchId: current.branch_id }, { allowOwn: false });

    await prisma.$transaction(async (tx) => {
      const result = await tx.job_postings.updateMany({
        where: { id, deleted_at: null, branch_id: current.branch_id }, data: { status: parsed.data.status },
      });
      if (!result.count) throw new NotFoundError('Job posting not found');
      await tx.audit_logs.create({ data: audit(req, id, 'updated', `Changed job status to ${parsed.data.status}`, current.branch_id) });
    });
    cacheService.invalidatePrefix('http:');
    return res.json({ success: true, data: { id, status: parsed.data.status } });
  } catch (error) { next(error); }
});

router.delete('/jobs/:id', async (req, res, next) => {
  try {
    const id = getId(req);
    const access = await requireModuleAccess(req, 'hire');
    const current = await prisma.job_postings.findFirst({
      where: { id, deleted_at: null }, select: { id: true, branch_id: true },
    });
    if (!current) throw new NotFoundError('Job posting not found');
    assertRecordAccess(access, { branchId: current.branch_id }, { allowOwn: false });

    await prisma.$transaction(async (tx) => {
      const result = await tx.job_postings.updateMany({
        where: { id, deleted_at: null, branch_id: current.branch_id },
        data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id },
      });
      if (!result.count) throw new NotFoundError('Job posting not found');
      await tx.audit_logs.create({ data: audit(req, id, 'deleted', 'Deleted job posting', current.branch_id) });
    });
    cacheService.invalidatePrefix('http:');
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

export const recruitmentJobRoutes = router;
