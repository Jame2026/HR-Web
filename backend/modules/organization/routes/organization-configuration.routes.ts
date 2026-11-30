import { createHash } from 'node:crypto';
import { Router, type Request, type RequestHandler } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { requireModuleAccess, assertRecordAccess } from '../../../middleware/guards/module-access.middleware.js';
import { cacheService } from '../../../services/cache.service.js';
import { serializeModelRow } from '../../../services/model-fields.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../../utils/http-error.js';

// Authentication is inherited from organization.routes.ts.
const router = Router();
const uuid = z.uuid();
const text = (max = 200) => z.string().trim().max(max).nullable().optional();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/, 'Use HH:MM or HH:MM:SS');
const nullableTime = time.nullable().optional();
const minutes = z.number().int().min(0).max(1440).optional();
const scheduleShape = {
  work_start_time: nullableTime, work_end_time: nullableTime,
  break_start_time: nullableTime, break_end_time: nullableTime,
  morning_check_in_start: nullableTime, morning_check_in_end: nullableTime,
  morning_check_out_start: nullableTime, morning_check_out_end: nullableTime,
  afternoon_check_in_start: nullableTime, afternoon_check_in_end: nullableTime,
  afternoon_check_out_start: nullableTime, afternoon_check_out_end: nullableTime,
  late_grace_minutes: minutes, early_leave_grace_minutes: minutes,
  is_four_punch_enabled: z.boolean().optional(),
};
const autoShape = { auto_checkout_time: time.optional(), is_auto_checkout_enabled: z.boolean().optional() };
const profileShape = {
  logo_url: z.string().max(500000).refine((value) => /^https?:\/\//i.test(value) || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value), 'Use an HTTP(S) URL or a raster data image').nullable().optional(),
  company_name: text(), registration_no: text(), vat_no: text(), industry: text(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(), rounding_digit: z.number().int().min(0).max(6).optional(),
  physical_address: text(2000), physical_city: text(), physical_province: text(), physical_postal_code: text(50), physical_country: text(),
  mailing_address: text(2000), mailing_city: text(), mailing_province: text(), mailing_postal_code: text(50), mailing_country: text(),
  phone_number: text(100), email: z.email().max(320).nullable().optional(),
  website: z.url().max(2000).refine((value) => /^https?:\/\//i.test(value), 'Use an HTTP(S) URL').nullable().optional(),
  legal_tax_number: text(), legal_name: text(), legal_business_activity: text(2000), legal_address: text(2000),
  legal_phone_number: text(100), legal_email: z.email().max(320).nullable().optional(),
};
const branchSchema = z.object({
  name: z.string().trim().min(1).max(200), location: z.string().trim().max(2000), manager_name: text(),
  status: z.enum(['active', 'inactive']).optional(), latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(), geofence_radius_m: z.number().int().min(1).max(100000).optional(),
  ...scheduleShape, ...profileShape, is_biometrics_enabled: z.boolean().optional(),
}).strict();
const branchPatch = branchSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const scheduleSchema = z.object({ ...scheduleShape, ...autoShape }).strict().refine((value) => Object.keys(value).length > 0, 'Provide a schedule field');
const jobSchema = z.object({
  name: z.string().trim().min(1).max(200), description: text(2000), code: z.string().trim().min(1).max(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/), status: z.enum(['active', 'disabled']), sort_order: z.number().int().min(0).max(100000),
}).strict();
const jobPatch = jobSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const jobMetaSchema = jobSchema.pick({ code: true, color: true, status: true }).partial();

function parse<T>(schema: z.ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input);
  if (!result.success) throw new ValidationError('Invalid organization input', z.flattenError(result.error));
  return result.data;
}
async function companyAccess(req: Request) {
  const access = await requireModuleAccess(req, 'branches');
  if (!access.global) {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
      select: { app_roles: { select: { branch_id: true } } }, orderBy: { updated_at: 'desc' },
    });
    if (!assignment?.app_roles || assignment.app_roles.branch_id) throw new ForbiddenError('Company-wide organization access is required');
  }
  return access;
}
async function branch(tx: Prisma.TransactionClient, branchId: string) {
  const row = await tx.branches.findFirst({ where: { id: branchId, deleted_at: null } });
  if (!row) throw new NotFoundError('Branch not found');
  return row;
}
function invalidate() {
  for (const prefix of ['ref:branches', 'ref:work_locations', 'ref:system_settings', 'ref:job_statuses', 'http:']) cacheService.invalidatePrefix(prefix);
}
async function setting(tx: Prisma.TransactionClient, key: string, value: string) {
  await tx.system_settings.upsert({ where: { key }, create: { key, value }, update: { value, updated_at: new Date() } });
}
async function readObject(tx: Prisma.TransactionClient, key: string): Promise<Record<string, unknown>> {
  const row = await tx.system_settings.findUnique({ where: { key }, select: { value: true } });
  if (!row?.value) return {};
  try {
    const value: unknown = JSON.parse(row.value);
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  } catch { /* Legacy malformed settings are not allowed to change response structure. */ }
  return {};
}
function timeData(input: z.infer<typeof scheduleSchema>) {
  const result: Record<string, Date | number | boolean | null> = {};
  for (const key of Object.keys(scheduleShape) as Array<keyof typeof scheduleShape>) {
    const value = input[key];
    if (value === undefined) continue;
    if (typeof value === 'string') {
      const timeValue = value.length === 5 ? `${value}:00` : value;
      result[key] = new Date(`1970-01-01T${timeValue}Z`);
    } else {
      result[key] = value;
    }
  }
  return result;
}

// Actor-bound durable receipts cover retries without replaying a stale mutation.
async function mutate(req: Request, operation: string, input: object, action: string,
  run: (tx: Prisma.TransactionClient) => Promise<{ entityId: string; branchId: string | null; data: unknown }>) {
  await companyAccess(req);
  const key = parse(uuid, req.get('Idempotency-Key')).toLowerCase();
  const digest = createHash('sha256').update(`${req.user!.id}:organization-config:${key}`).digest('hex');
  const receiptId = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
  const hash = createHash('sha256').update(JSON.stringify({ operation, input })).digest('hex');
  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('organization-configuration', 0))`;
    const prior = await tx.audit_logs.findFirst({ where: { entity_type: 'organization_config_request', entity_id: receiptId }, select: { metadata: true } });
    if (prior) {
      const meta = prior.metadata as { request_hash?: string; result?: Prisma.JsonValue } | null;
      if (meta?.request_hash !== hash) throw new ConflictError('Idempotency-Key was used for another request');
      return meta.result;
    }
    const result = await run(tx);
    const data = JSON.parse(JSON.stringify(result.data)) as Prisma.InputJsonValue;
    await tx.audit_logs.create({ data: { module: 'branches', action, entity_type: 'organization_config_request', entity_id: receiptId,
      actor_name: req.user!.email || req.user!.id, actor_role: req.user!.role || 'Staff', branch_id: result.branchId,
      description: operation, metadata: { actor_id: req.user!.id, target_id: result.entityId, request_hash: hash, result: data } } });
    return data;
  });
  invalidate();
  return result;
}
async function writeBranch(tx: Prisma.TransactionClient, input: Partial<z.infer<typeof branchSchema>>, branchId?: string) {
  const { is_biometrics_enabled, ...body } = input;
  // Validated schedule strings must be converted to PostgreSQL time values.
  const data = { ...body, ...timeData(body) };
  const row = branchId
    ? await tx.branches.update({ where: { id: branchId }, data: { ...data, updated_at: new Date() } as Prisma.branchesUpdateInput })
    : await tx.branches.create({ data: data as Prisma.branchesCreateInput });
  const previous = await readObject(tx, `bu_profile_${row.id}`);
  const profile = Object.fromEntries(Object.keys(profileShape).filter((key) => key in input).map((key) => [key, input[key as keyof typeof input]]));
  await setting(tx, `bu_profile_${row.id}`, JSON.stringify({ ...previous, ...profile, ...(is_biometrics_enabled === undefined ? {} : { is_biometrics_enabled }) }));
  return { entityId: row.id, branchId: row.id, data: { ...serializeModelRow('branches', row), is_biometrics_enabled: is_biometrics_enabled ?? previous.is_biometrics_enabled } };
}
export const createOrganizationBranch: RequestHandler = async (req, res, next) => {
  try {
    const input = parse(branchSchema, req.body);
    res.status(201).json({ success: true, data: await mutate(req, 'Create branch', input, 'created', (tx) => writeBranch(tx, input)) });
  } catch (error) { next(error); }
};
router.post('/branches', createOrganizationBranch);
export const updateOrganizationBranch: RequestHandler = async (req, res, next) => {
  try {
    const id = parse(uuid, req.params.id); const input = parse(branchPatch, req.body);
    const result = await mutate(req, `Update branch ${id}`, input, 'updated', async (tx) => { await branch(tx, id); return writeBranch(tx, input, id); });
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
};
router.put('/branches/:id', updateOrganizationBranch);
export const deleteOrganizationBranch: RequestHandler = async (req, res, next) => {
  try {
    const id = parse(uuid, req.params.id);
    const result = await mutate(req, `Delete branch ${id}`, {}, 'deleted', async (tx) => {
      await branch(tx, id);
      await tx.branches.update({ where: { id }, data: { deleted_at: new Date(), deleted_by: req.user!.id, updated_at: new Date() } });
      return { entityId: id, branchId: id, data: { id } };
    });
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
};
router.delete('/branches/:id', deleteOrganizationBranch);
router.get('/branches/:id/schedule', async (req, res, next) => {
  try {
    const id = parse(uuid, req.params.id); const access = await requireModuleAccess(req, 'branches');
    assertRecordAccess(access, { branchId: id }, { allowOwn: false });
    const row = await branch(prisma, id);
    const settings = await prisma.system_settings.findMany({ where: { key: { in: [`bu_auto_checkout_time_${id}`, `bu_auto_checkout_enabled_${id}`] } }, select: { key: true, value: true } });
    const values = new Map(settings.map((value) => [value.key, value.value]));
    res.json({ success: true, data: { ...serializeModelRow('branches', row), auto_checkout_time: values.get(`bu_auto_checkout_time_${id}`) || '18:00:00', is_auto_checkout_enabled: values.get(`bu_auto_checkout_enabled_${id}`) !== 'false' } });
  } catch (error) { next(error); }
});
router.put('/branches/:id/schedule', async (req, res, next) => {
  try {
    const id = parse(uuid, req.params.id); const input = parse(scheduleSchema, req.body);
    const result = await mutate(req, `Update branch schedule ${id}`, input, 'updated', async (tx) => {
      await branch(tx, id);
      const data = timeData(input);
      await tx.branches.update({ where: { id }, data: { ...data, updated_at: new Date() } });
      const sites = await tx.work_locations.findMany({ where: { branch_id: id, deleted_at: null }, select: { id: true } });
      await tx.work_locations.updateMany({ where: { id: { in: sites.map((site) => site.id) } }, data });
      const values = [
        ...(input.auto_checkout_time === undefined ? [] : [['auto_checkout_time', input.auto_checkout_time.length === 5 ? `${input.auto_checkout_time}:00` : input.auto_checkout_time]]),
        ...(input.is_auto_checkout_enabled === undefined ? [] : [['auto_checkout_enabled', String(input.is_auto_checkout_enabled)]]),
      ];
      for (const [suffix, value] of values) {
        await setting(tx, `bu_${suffix}_${id}`, value);
        for (const site of sites) await setting(tx, `site_${suffix}_${site.id}`, value);
      }
      if (input.is_four_punch_enabled !== undefined) await setting(tx, `bu_four_punch_${id}`, String(input.is_four_punch_enabled));
      return { entityId: id, branchId: id, data: { id } };
    });
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
async function jobResult(tx: Prisma.TransactionClient, row: Awaited<ReturnType<typeof prisma.job_statuses.findFirstOrThrow>>) {
  const parsed = jobMetaSchema.safeParse(await readObject(tx, `job_status_${row.id}`));
  const meta = parsed.success ? parsed.data : {};
  return { ...serializeModelRow('job_statuses', row), code: meta.code ?? row.name.toLowerCase().replace(/\s+/g, '_'), color: meta.color ?? '#64748b', status: meta.status ?? 'active' };
}
router.get('/job-statuses', async (req, res, next) => {
  try {
    const access = await requireModuleAccess(req, 'branches');
    const rows = await prisma.job_statuses.findMany({ where: { deleted_at: null, ...(!access.global && access.branchId ? { OR: [{ branch_id: null }, { branch_id: access.branchId }] } : {}) }, orderBy: [{ sort_order: 'asc' }, { name: 'asc' }] });
    res.json({ success: true, data: await Promise.all(rows.map((row) => jobResult(prisma, row))) });
  } catch (error) { next(error); }
});
router.post('/job-statuses', async (req, res, next) => {
  try {
    const input = parse(jobSchema, req.body);
    const result = await mutate(req, 'Create job status', input, 'created', async (tx) => {
      const { code, color, status, ...data } = input;
      const row = await tx.job_statuses.create({ data: { ...data, branch_id: null } });
      await setting(tx, `job_status_${row.id}`, JSON.stringify({ code, color, status }));
      return { entityId: row.id, branchId: null, data: await jobResult(tx, row) };
    });
    res.status(201).json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.put('/job-statuses/:id', async (req, res, next) => {
  try {
    const id = parse(uuid, req.params.id); const input = parse(jobPatch, req.body);
    const result = await mutate(req, `Update job status ${id}`, input, 'updated', async (tx) => {
      const existing = await tx.job_statuses.findFirst({ where: { id, deleted_at: null } });
      if (!existing) throw new NotFoundError('Job status not found');
      const { code, color, status, ...data } = input;
      const row = await tx.job_statuses.update({ where: { id }, data: { ...data, updated_at: new Date() } });
      const previous = jobMetaSchema.safeParse(await readObject(tx, `job_status_${id}`));
      await setting(tx, `job_status_${id}`, JSON.stringify({ ...(previous.success ? previous.data : {}),
        ...(code === undefined ? {} : { code }), ...(color === undefined ? {} : { color }), ...(status === undefined ? {} : { status }) }));
      return { entityId: id, branchId: row.branch_id, data: await jobResult(tx, row) };
    });
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
router.delete('/job-statuses/:id', async (req, res, next) => {
  try {
    const id = parse(uuid, req.params.id);
    const result = await mutate(req, `Delete job status ${id}`, {}, 'deleted', async (tx) => {
      const existing = await tx.job_statuses.findFirst({ where: { id, deleted_at: null } });
      if (!existing) throw new NotFoundError('Job status not found');
      await tx.job_statuses.update({ where: { id }, data: { deleted_at: new Date(), updated_at: new Date() } });
      return { entityId: id, branchId: existing.branch_id, data: { id } };
    });
    res.json({ success: true, data: result });
  } catch (error) { next(error); }
});
export const organizationConfigurationRoutes = router;
