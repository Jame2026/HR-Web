import { Router, type Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { prisma } from '../config/database.js';
import { assertRecordAccess, requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { projectEmployee } from '../services/employee-projection.js';
import { cacheService } from '../services/cache.service.js';
import { ConflictError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { candidateController } from '../controllers/candidate.controller.js';

// Mounted inside the authenticated recruitment router.
const router = Router();
router.get('/candidates/search', candidateController.searchCandidates);
router.get('/candidates/resolve/:id', candidateController.resolveCandidateReference);
router.get('/candidates/:id/approval', candidateController.getApproval);
router.put('/candidates/:id/approval', candidateController.saveApproval);
router.get('/jobs/:jobId/approval-context', candidateController.getApprovalContext);
router.patch('/candidates/:id/resume', candidateController.updateResume);
router.patch('/candidates/:id/documents', candidateController.updateDocuments);
router.patch('/candidates/:id/stage', candidateController.updateStage);
router.get('/hiring-modal-data', candidateController.getHiringModalData);
router.post('/candidates/:id/evaluations', candidateController.recordEvaluation);
router.post('/candidates/:id/interviews', candidateController.createInterview);
router.get('/candidates/:id/interviews', candidateController.getCandidateInterviews);
router.patch('/interviews/:id/feedback', candidateController.saveInterviewFeedback);
router.patch('/interviews/:id', candidateController.updateInterview);
router.delete('/interviews/:id', candidateController.deleteInterview);
const uuid = z.string().uuid();
const optionalText = z.string().trim().max(20000).nullable().optional();
const stringList = z.array(z.string().trim().min(1).max(500)).max(100).optional();
const profileSchema = z.object({
  full_name: z.string().trim().min(1).max(500), email: z.string().trim().email().max(320),
  job_posting_id: uuid,
  phone: z.string().trim().max(100).nullable().optional(), location: optionalText,
  education: optionalText, work_experience: optionalText, skills: stringList, languages: stringList,
  expected_salary: z.number().min(0).max(9999999999.99).nullable().optional(),
  notice_period: optionalText, assigned_recruiter_id: uuid.nullable().optional(),
  resume_url: z.string().max(4000).nullable().optional(), resume_name: z.string().max(500).nullable().optional(),
  tags: stringList, source: z.string().trim().max(200).nullable().optional(), notes: optionalText,
}).strict();
const profilePatchSchema = profileSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a profile field to update');
type ProfileInput = z.infer<typeof profilePatchSchema>;
function profileData(input: ProfileInput) {
  return { full_name: input.full_name, email: input.email, phone: input.phone, location: input.location,
    education: input.education, work_experience: input.work_experience, skills: input.skills,
    languages: input.languages, expected_salary: input.expected_salary, notice_period: input.notice_period,
    assigned_recruiter_id: input.assigned_recruiter_id, tags: input.tags, source: input.source, notes: input.notes,
    resume_url: input.resume_url, resume_name: input.resume_name };
}
const ratingSchema = z.object({ rating: z.number().int().min(0).max(5).nullable() }).strict();
const applicationSchema = z.object({
  job_posting_id: uuid,
  source: z.string().trim().max(200).nullable().optional(),
  notes: z.string().trim().max(20000).nullable().optional(),
}).strict();
const attachmentSchema = z.object({
  name: z.string().trim().min(1).max(500),
  url: z.string().max(4000).refine((value) => /^\/(?!\/)/.test(value) || (/^https?:\/\//i.test(value) && z.string().url().safeParse(value).success), 'Use an HTTP URL or site path'),
  size: z.number().int().min(0).max(2147483647),
  type: z.string().max(255),
}).strict();
const relations = {
  job_postings: { select: { id: true, title: true, department: true, branch_id: true, branches: { select: { id: true, name: true, manager_name: true } } } },
  employees_candidates_assigned_recruiter_idToemployees: { select: { id: true, first_name: true, last_name: true, email: true } },
} satisfies Prisma.candidatesInclude;

function candidateId(req: Request) {
  const parsed = uuid.safeParse(req.params.id);
  if (!parsed.success) throw new ValidationError('Invalid candidate ID');
  return parsed.data;
}

async function scope(req: Request, allowDeleted = false): Promise<Prisma.candidatesWhereInput> {
  const access = await requireModuleAccess(req, 'hire');
  const query = z.object({ branchId: uuid.optional(), includeDeleted: z.enum(['true', 'false']).optional() }).strict().safeParse(req.query);
  if (!query.success) throw new ValidationError('Invalid candidate query', query.error.flatten());
  if (query.data.includeDeleted === 'true' && !allowDeleted) throw new ValidationError('includeDeleted is only available on the candidate list');
  if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
  const branchId = query.data.branchId || (access.global ? null : access.branchId);
  return { ...(query.data.includeDeleted === 'true' ? {} : { deleted_at: null }), ...(branchId ? { job_postings: { branch_id: branchId } } : {}) };
}

type CandidateRow = Prisma.candidatesGetPayload<{ include: typeof relations }>;
function present(row: CandidateRow) {
  const { employees_candidates_assigned_recruiter_idToemployees: recruiter, ...rest } = row;
  return {
    ...rest,
    date_of_birth: row.date_of_birth?.toISOString().slice(0, 10) ?? null,
    fdc_end_date: row.fdc_end_date?.toISOString().slice(0, 10) ?? null,
    start_date: row.start_date?.toISOString().slice(0, 10) ?? null,
    expected_salary: row.expected_salary == null ? null : Number(row.expected_salary),
    basic_salary: row.basic_salary == null ? null : Number(row.basic_salary),
    assigned_recruiter: recruiter ? projectEmployee(recruiter, false) : null,
  };
}

router.get('/candidates', async (req, res, next) => {
  try {
    const rows = await prisma.candidates.findMany({ where: await scope(req, true), include: relations, orderBy: [{ applied_at: 'desc' }, { id: 'asc' }] });
    return res.json({ success: true, data: rows.map(present) });
  } catch (error) { next(error); }
});

router.get('/candidates/documents/for-employee', candidateController.getDocumentsForEmployee);

router.get('/candidates/:id', async (req, res, next) => {
  try {
    const row = await prisma.candidates.findFirst({ where: { ...await scope(req), id: candidateId(req) }, include: relations });
    if (!row) throw new NotFoundError('Candidate not found');
    return res.json({ success: true, data: present(row) });
  } catch (error) { next(error); }
});

function audit(req: Request, id: string, action: string, description: string, branchId: string | null) {
  return { module: 'hire', entity_type: 'candidate', entity_id: id, action, description, branch_id: branchId,
    actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff' };
}
function invalidate() { cacheService.invalidatePrefix('http:'); }

router.post('/candidates', async (req, res, next) => {
  try {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid candidate profile', parsed.error.flatten());
    const input = parsed.data;
    const key = uuid.safeParse(req.get('Idempotency-Key'));
    if (!key.success) throw new ValidationError('Provide a UUID Idempotency-Key header');
    const access = await requireModuleAccess(req, 'hire');
    const where = await scope(req);
    // A durable, actor-specific candidate ID prevents duplicate registrations on network retries.
    const digest = createHash('sha256').update(`${req.user!.id}:candidate:${key.data.toLowerCase()}`).digest('hex');
    const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
    const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const result = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${id}, 0))`;
      const job = await tx.job_postings.findFirst({ where: { id: input.job_posting_id, deleted_at: null }, select: { branch_id: true } });
      if (!job) throw new NotFoundError('Job posting not found');
      assertRecordAccess(access, { branchId: job.branch_id }, { allowOwn: false });
      const existing = await tx.candidates.findUnique({ where: { id }, select: { id: true } });
      const entry = await tx.audit_logs.findFirst({ where: { entity_type: 'candidate', entity_id: id, action: 'created' }, select: { metadata: true }, orderBy: { created_at: 'asc' } });
      if (!existing && entry) throw new ConflictError('The candidate registered with this key was removed; use a new registration request');
      if (existing) {
        const metadata = entry?.metadata;
        if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) || metadata.request_hash !== hash || metadata.actor_id !== req.user!.id) {
          throw new ConflictError('This Idempotency-Key was already used for a different candidate request');
        }
        const item = await tx.candidates.findFirst({ where: { ...where, id }, include: relations });
        if (!item) throw new ConflictError('The previously created candidate is deleted or outside your current scope');
        return { item, created: false };
      }
      if (input.assigned_recruiter_id && !await tx.employees.findFirst({ where: { id: input.assigned_recruiter_id, deleted_at: null }, select: { id: true } })) {
        throw new ValidationError('Recruiter not found');
      }
      const item = await tx.candidates.create({ data: { ...profileData(input), id, full_name: input.full_name, email: input.email, job_posting_id: input.job_posting_id, stage: 'cv_received' }, include: relations });
      await tx.candidate_applications.create({ data: { candidate_id: id, job_posting_id: input.job_posting_id, stage: 'cv_received', source: input.source, notes: input.notes, outcome: 'in_progress' } });
      await tx.audit_logs.create({ data: { ...audit(req, id, 'created', 'Created candidate and initial application', job.branch_id), metadata: { request_hash: hash, actor_id: req.user!.id } } });
      return { item, created: true };
    }, { timeout: 10000 });
    invalidate();
    return res.status(result.created ? 201 : 200).json({ success: true, data: present(result.item) });
  } catch (error) { next(error); }
});

router.patch('/candidates/:id/profile', async (req, res, next) => {
  try {
    const id = candidateId(req);
    const parsed = profilePatchSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid candidate profile', parsed.error.flatten());
    const input = parsed.data;
    const where = { ...await scope(req), id };
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.candidates.findFirst({ where, include: relations });
      if (!item) throw new NotFoundError('Candidate not found');
      if (input.job_posting_id && input.job_posting_id !== item.job_posting_id) throw new ConflictError('Use the candidate application workflow to change jobs');
      if (input.assigned_recruiter_id && !await tx.employees.findFirst({ where: { id: input.assigned_recruiter_id, deleted_at: null }, select: { id: true } })) throw new ValidationError('Recruiter not found');
      const updated = await tx.candidates.updateMany({ where, data: profileData(input) });
      if (!updated.count) throw new NotFoundError('Candidate not found');
      await tx.audit_logs.create({ data: audit(req, id, 'updated', 'Updated candidate profile', item.job_postings?.branch_id ?? null) });
      return tx.candidates.findUniqueOrThrow({ where: { id }, include: relations });
    });
    invalidate();
    return res.json({ success: true, data: present(row) });
  } catch (error) { next(error); }
});

router.patch('/candidates/:id/rating', validateBody(ratingSchema), async (req, res, next) => {
  try {
    const id = candidateId(req);
    const where = { ...await scope(req), id };
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.candidates.updateMany({ where, data: { rating: req.body.rating } });
      if (!result.count) throw new NotFoundError('Candidate not found');
      const item = await tx.candidates.findUniqueOrThrow({ where: { id }, include: relations });
      await tx.audit_logs.create({ data: audit(req, id, 'updated', 'Updated candidate rating', item.job_postings?.branch_id ?? null) });
      return item;
    });
    invalidate();
    return res.json({ success: true, data: present(row) });
  } catch (error) { next(error); }
});

router.get('/candidates/:id/applications', async (req, res, next) => {
  try {
    const id = candidateId(req);
    const where = { ...await scope(req), id };
    if (!await prisma.candidates.findFirst({ where, select: { id: true } })) throw new NotFoundError('Candidate not found');
    const access = await requireModuleAccess(req, 'hire');
    const rows = await prisma.candidate_applications.findMany({
      where: { candidate_id: id, ...(access.branchId ? { job_postings: { branch_id: access.branchId } } : {}) },
      include: { job_postings: { select: { id: true, title: true, department: true, location: true, branches: { select: { name: true } } } } },
      orderBy: { applied_at: 'desc' },
    });
    return res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.post('/candidates/:id/applications', validateBody(applicationSchema), async (req, res, next) => {
  try {
    const id = candidateId(req);
    const candidateWhere = { ...await scope(req), id };
    const access = await requireModuleAccess(req, 'hire');
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM public.candidates WHERE id = ${id}::uuid FOR UPDATE`;
      const candidate = await tx.candidates.findFirst({ where: candidateWhere, select: { id: true, stage: true, source: true, job_postings: { select: { branch_id: true } } } });
      if (!candidate) throw new NotFoundError('Candidate not found');
      const job = await tx.job_postings.findFirst({ where: { id: req.body.job_posting_id, deleted_at: null, status: 'active' }, select: { id: true, branch_id: true } });
      if (!job) throw new NotFoundError('Active job posting not found');
      assertRecordAccess(access, { branchId: job.branch_id }, { allowOwn: false });
      const existing = await tx.candidate_applications.findFirst({ where: { candidate_id: id, job_posting_id: job.id } });
      if (existing) return { row: existing, created: false };
      const row = await tx.candidate_applications.create({ data: {
        candidate_id: id, job_posting_id: job.id, stage: candidate.stage || 'cv_received',
        source: req.body.source || candidate.source || 'Direct', outcome: 'in_progress', notes: req.body.notes ?? null,
      } });
      await tx.audit_logs.create({ data: audit(req, row.id, 'created', 'Added candidate to a job application pipeline', job.branch_id) });
      return { row, created: true };
    }, { timeout: 10000 });
    invalidate();
    return res.status(result.created ? 201 : 200).json({ success: true, data: result.row });
  } catch (error) { next(error); }
});

router.post('/candidates/:id/documents', validateBody(attachmentSchema), async (req, res, next) => {
  try {
    const id = candidateId(req);
    const where = { ...await scope(req), id };
    if (!await prisma.candidates.findFirst({ where, select: { id: true } })) throw new NotFoundError('Candidate not found');
    const row = await prisma.$transaction(async (tx) => {
      // Serializes appends to this record, so simultaneous uploads cannot overwrite each other's documents.
      await tx.$queryRaw`SELECT id FROM public.candidates WHERE id = ${id}::uuid FOR UPDATE`;
      const item = await tx.candidates.findFirst({ where, include: relations });
      if (!item) throw new NotFoundError('Candidate not found');
      const document = { name: req.body.name as string, url: req.body.url as string, size: req.body.size as number,
        type: req.body.type as string, uploaded_at: new Date().toISOString() };
      if (item.documents !== null && !Array.isArray(item.documents)) throw new ValidationError('Existing candidate documents must be repaired before appending');
      const existing = Array.isArray(item.documents) ? item.documents : [];
      const documents = existing.length ? existing : item.resume_url ? [{ name: item.resume_name || 'Resume', url: item.resume_url }] : [];
      if (documents.some((entry) => entry && typeof entry === 'object' && !Array.isArray(entry) && entry.url === document.url)) return item;
      if (documents.length >= 100) throw new ValidationError('A candidate may have at most 100 documents');
      const updated = await tx.candidates.update({ where: { id }, data: { documents: [...documents, document] as Prisma.InputJsonValue, resume_url: document.url, resume_name: document.name }, include: relations });
      await tx.audit_logs.create({ data: audit(req, id, 'updated', 'Attached candidate document', item.job_postings?.branch_id ?? null) });
      return updated;
    });
    invalidate();
    return res.status(201).json({ success: true, data: present(row) });
  } catch (error) { next(error); }
});

router.delete('/candidates/:id', async (req, res, next) => {
  try {
    const id = candidateId(req);
    const where = { ...await scope(req), id };
    await prisma.$transaction(async (tx) => {
      const result = await tx.candidates.updateMany({ where, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user!.id } });
      if (!result.count) throw new NotFoundError('Candidate not found');
      const item = await tx.candidates.findUniqueOrThrow({ where: { id }, select: { job_postings: { select: { branch_id: true } } } });
      await tx.audit_logs.create({ data: audit(req, id, 'deleted', 'Deleted candidate', item.job_postings?.branch_id ?? null) });
    });
    invalidate();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

export const candidateRoutes = router;
