import { createHash } from 'node:crypto';
import { Router, type Request } from 'express';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, requireModuleAccess, type ModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { serializeModelRow } from '../../../services/model-fields.js';
import { cacheService } from '../../../services/cache.service.js';
import { ConflictError, NotFoundError, ValidationError } from '../../../utils/http-error.js';
import { companyAccess } from './organization-configuration.routes.js';
import { assertSiteValues, assertUniqueSiteName, CLOCK_IN_TYPES, siteChanges } from '../services/work-site-rules.js';

// Mounted by the already authenticated organization router.
const router = Router();
const uuid = z.uuid();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/, 'Use HH:MM:SS');
const text = (max: number) => z.string().trim().max(max).nullable().optional();
const siteSchema = z.object({
  branch_id: uuid,
  name: z.string().trim().min(1).max(200),
  description: text(2000), site_type: text(100), address: text(2000), city: text(200),
  province: text(200), postal_code: text(50), country: text(200), phone_number: text(100),
  email: z.string().trim().pipe(z.email().max(320)).nullable().optional(),
  website: z.string().trim().pipe(z.url().max(2000).refine((value) => /^https?:\/\//i.test(value), 'Use an HTTP(S) website')).nullable().optional(),
  status: z.enum(['active', 'disabled']).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  geofence_radius_m: z.number().int().min(1).max(100000).optional(),
  late_grace_minutes: z.number().int().min(0).max(1440).optional(),
  early_leave_grace_minutes: z.number().int().min(0).max(1440).optional(),
  work_start_time: time.optional(), work_end_time: time.optional(),
  break_start_time: time.optional(), break_end_time: time.optional(),
  morning_check_in_start: time.optional(), morning_check_in_end: time.optional(),
  morning_check_out_start: time.optional(), morning_check_out_end: time.optional(),
  afternoon_check_in_start: time.optional(), afternoon_check_in_end: time.optional(),
  afternoon_check_out_start: time.optional(), afternoon_check_out_end: time.optional(),
  is_four_punch_enabled: z.boolean().optional(),
  clock_in_type: z.enum(CLOCK_IN_TYPES).nullable().optional(),
  auto_checkout_time: time.optional(), is_auto_checkout_enabled: z.boolean().optional(),
  additional_branch_ids: z.array(uuid).max(25).optional(),
}).strict();
const updateSchema = siteSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
type SiteInput = Partial<z.infer<typeof siteSchema>>;

function compareText(a: string, b: string) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function id(value: unknown): string {
  const result = uuid.safeParse(value);
  if (!result.success) throw new ValidationError('Invalid record ID');
  return result.data.toLowerCase();
}
function parseInput(body: unknown, create: boolean): SiteInput {
  const parsed = (create ? siteSchema : updateSchema).safeParse(body);
  if (!parsed.success) throw new ValidationError('Invalid work site', z.flattenError(parsed.error));
  return { ...parsed.data, ...(parsed.data.branch_id ? { branch_id: parsed.data.branch_id.toLowerCase() } : {}),
    ...(parsed.data.additional_branch_ids ? { additional_branch_ids: [...new Set(parsed.data.additional_branch_ids.map((value) => value.toLowerCase()))].sort(compareText) } : {}) };
}
const toTime = (value: string | undefined) => value === undefined ? undefined : new Date(`1970-01-01T${value}Z`);
function siteData(input: SiteInput) {
  return {
    name: input.name, description: input.description, site_type: input.site_type,
    address: input.address, city: input.city, province: input.province, postal_code: input.postal_code,
    country: input.country, phone_number: input.phone_number, email: input.email, website: input.website,
    status: input.status, latitude: input.latitude, longitude: input.longitude, geofence_radius_m: input.geofence_radius_m,
    late_grace_minutes: input.late_grace_minutes, early_leave_grace_minutes: input.early_leave_grace_minutes,
    work_start_time: toTime(input.work_start_time), work_end_time: toTime(input.work_end_time),
    break_start_time: toTime(input.break_start_time), break_end_time: toTime(input.break_end_time),
    morning_check_in_start: toTime(input.morning_check_in_start), morning_check_in_end: toTime(input.morning_check_in_end),
    morning_check_out_start: toTime(input.morning_check_out_start), morning_check_out_end: toTime(input.morning_check_out_end),
    afternoon_check_in_start: toTime(input.afternoon_check_in_start), afternoon_check_in_end: toTime(input.afternoon_check_in_end),
    afternoon_check_out_start: toTime(input.afternoon_check_out_start), afternoon_check_out_end: toTime(input.afternoon_check_out_end),
    is_four_punch_enabled: input.is_four_punch_enabled,
    clock_in_type: input.clock_in_type,
  };
}
function deterministicId(value: string) {
  const digest = createHash('sha256').update(value).digest('hex');
  return `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
}
function requestReceipt(req: Request, input: object) {
  const parsed = uuid.safeParse(req.get('Idempotency-Key'));
  if (!parsed.success) throw new ValidationError('Provide a UUID Idempotency-Key header');
  const key = parsed.data.toLowerCase();
  return { id: deterministicId(`${req.user!.id}:work-sites:${key}`), hash: createHash('sha256').update(JSON.stringify(input)).digest('hex') };
}
async function lockWrites(tx: Prisma.TransactionClient) {
  // The legacy schema has no unique constraint on defaults. Serialize this API's
  // writes to keep concurrent creates/default changes consistent without a migration.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended('organization-work-sites', 0))`;
}
async function checkBranches(tx: Prisma.TransactionClient, access: ModuleAccess, branchIds: string[]) {
  for (const branchId of branchIds) assertRecordAccess(access, { branchId }, { allowOwn: false });
  const branches = await tx.branches.findMany({ where: { id: { in: branchIds }, deleted_at: null }, select: { id: true } });
  if (branches.length !== branchIds.length) throw new NotFoundError('One or more branches are unavailable');
}
async function currentSite(tx: Prisma.TransactionClient, access: ModuleAccess, siteId: string) {
  const site = await tx.work_locations.findFirst({ where: { id: siteId, deleted_at: null, branches: { deleted_at: null } } });
  if (!site) throw new NotFoundError('Work site not found');
  assertRecordAccess(access, { branchId: site.branch_id }, { allowOwn: false });
  return site;
}
async function priorReceipt(tx: Prisma.TransactionClient, receipt: { id: string; hash: string }) {
  const prior = await tx.audit_logs.findFirst({ where: { entity_type: 'work_site_request', entity_id: receipt.id }, select: { metadata: true } });
  if (!prior) return null;
  const metadata = prior.metadata;
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata) || metadata.request_hash !== receipt.hash || !Array.isArray(metadata.site_ids) || metadata.site_ids.some((value) => typeof value !== 'string')) {
    throw new ConflictError('This Idempotency-Key was already used for another request');
  }
  return metadata.site_ids as string[];
}
async function audit(tx: Prisma.TransactionClient, req: Request, receipt: { id: string; hash: string }, action: string, siteIds: string[], branchId: string, changes: ReturnType<typeof siteChanges> = []) {
  const turned = changes.find((change) => change.field === 'status');
  let description = `${action} work site`;
  if (turned && action === 'updated') description = turned.to === 'disabled' ? 'turned off work site' : 'turned on work site';
  await tx.audit_logs.create({ data: { module: 'branches', action, entity_type: 'work_site_request', entity_id: receipt.id,
    actor_name: req.user!.email || req.user!.id, actor_role: req.user!.role || 'Staff', branch_id: branchId,
    description, metadata: { request_hash: receipt.hash, actor_id: req.user!.id, site_ids: siteIds, changes } } });
}
async function saveAutoCheckout(tx: Prisma.TransactionClient, siteId: string, input: SiteInput) {
  const values = [
    ...(input.auto_checkout_time === undefined ? [] : [{ key: `site_auto_checkout_time_${siteId}`, value: input.auto_checkout_time }]),
    ...(input.is_auto_checkout_enabled === undefined ? [] : [{ key: `site_auto_checkout_enabled_${siteId}`, value: String(input.is_auto_checkout_enabled) }]),
  ];
  for (const value of values) await tx.system_settings.upsert({ where: { key: value.key }, create: value, update: { value: value.value, updated_at: new Date() } });
}
function invalidateSites() {
  cacheService.invalidatePrefix('ref:work_locations');
  cacheService.invalidatePrefix('ref:system_settings');
  cacheService.invalidatePrefix('http:');
}

router.get('/work-sites', async (req, res, next) => {
  try {
    const access = await requireModuleAccess(req, 'branches');
    const branchId = req.query.branchId === undefined ? undefined : id(req.query.branchId);
    if (branchId) assertRecordAccess(access, { branchId }, { allowOwn: false });
    const rows = await prisma.work_locations.findMany({ where: { deleted_at: null, branches: { deleted_at: null },
      ...((branchId || (!access.global && access.branchId)) ? { branch_id: branchId || access.branchId! } : {}) },
      orderBy: [{ is_default: 'desc' }, { name: 'asc' }] });
    const keys = rows.flatMap((site) => [`site_auto_checkout_time_${site.id}`, `site_auto_checkout_enabled_${site.id}`]);
    const settings = keys.length ? await prisma.system_settings.findMany({ where: { key: { in: keys } }, select: { key: true, value: true } }) : [];
    const settingsMap = new Map(settings.map((setting) => [setting.key, setting.value]));
    return res.json({ success: true, data: rows.map((site) => {
      const storedTime = settingsMap.get(`site_auto_checkout_time_${site.id}`);
      const rawTime = typeof storedTime === 'string' && storedTime.length > 0 ? storedTime : '18:00:00';
      const checkoutTime = rawTime.length === 5 ? `${rawTime}:00` : rawTime;
      return { ...serializeModelRow('work_locations', site), auto_checkout_time: time.safeParse(checkoutTime).success ? checkoutTime : '18:00:00',
        is_auto_checkout_enabled: settingsMap.get(`site_auto_checkout_enabled_${site.id}`) !== 'false' };
    }) });
  } catch (error) { next(error); }
});

router.post('/work-sites', async (req, res, next) => {
  try {
    const access = await companyAccess(req);
    const input = parseInput(req.body, true);
    const branchIds = [...new Set([input.branch_id!, ...(input.additional_branch_ids || [])])].sort(compareText);
    const receipt = requestReceipt(req, { action: 'create', input });
    const siteIds = await prisma.$transaction(async (tx) => {
      await lockWrites(tx);
      await checkBranches(tx, access, branchIds);
      const previous = await priorReceipt(tx, receipt);
      if (previous) {
        const rows = await tx.work_locations.findMany({ where: { id: { in: previous }, deleted_at: null }, select: { id: true } });
        if (rows.length !== previous.length) throw new ConflictError('A site from this request was removed; use a new request');
        return previous;
      }
      const ids: string[] = [];
      // Return the primary branch first regardless of UUID sort order.
      for (const branchId of [input.branch_id!, ...branchIds.filter((value) => value !== input.branch_id)]) {
        const siteId = branchId === input.branch_id ? receipt.id : deterministicId(`${receipt.id}:${branchId}`);
        const existing = await tx.work_locations.count({ where: { branch_id: branchId, deleted_at: null } });
        assertSiteValues(input);
        await assertUniqueSiteName(tx, branchId, input.name!);
        await tx.work_locations.create({ data: { ...siteData(input), id: siteId, name: input.name!, branch_id: branchId, is_default: existing === 0 && input.status !== 'disabled' } });
        await saveAutoCheckout(tx, siteId, { auto_checkout_time: input.auto_checkout_time ?? '18:00:00', is_auto_checkout_enabled: input.is_auto_checkout_enabled ?? true });
        ids.push(siteId);
      }
      await audit(tx, req, receipt, 'created', ids, input.branch_id!, siteChanges(null, siteData(input)));
      return ids;
    }, { timeout: 10000 });
    invalidateSites();
    return res.status(201).json({ success: true, data: { id: siteIds[0], ids: siteIds } });
  } catch (error) { next(error); }
});

router.put('/work-sites/:id', async (req, res, next) => {
  try {
    const access = await companyAccess(req);
    const siteId = id(req.params.id);
    const input = parseInput(req.body, false);
    const receipt = requestReceipt(req, { action: 'update', site_id: siteId, input });
    const siteIds = await prisma.$transaction(async (tx) => {
      await lockWrites(tx);
      const site = await currentSite(tx, access, siteId);
      if (input.branch_id && input.branch_id !== site.branch_id) throw new ConflictError('Create a new site in the destination branch instead of moving an existing site');
      const copies = (input.additional_branch_ids || []).filter((value) => value !== site.branch_id);
      await checkBranches(tx, access, [...new Set([site.branch_id, ...copies])]);
      const previous = await priorReceipt(tx, receipt);
      if (previous) return previous;
      assertSiteValues(input, site);
      if (input.name !== undefined) await assertUniqueSiteName(tx, site.branch_id, input.name, siteId);
      const saved = await tx.work_locations.update({ where: { id: siteId }, data: { ...siteData(input), ...(input.status === 'disabled' ? { is_default: false } : {}) } });
      await saveAutoCheckout(tx, siteId, input);
      const settings = await tx.system_settings.findMany({ where: { key: { in: [`site_auto_checkout_time_${siteId}`, `site_auto_checkout_enabled_${siteId}`] } }, select: { key: true, value: true } });
      const settingsMap = new Map(settings.map((value) => [value.key, value.value]));
      const ids = [siteId];
      for (const branchId of copies) {
        const copyId = deterministicId(`${receipt.id}:${branchId}`);
        const existing = await tx.work_locations.count({ where: { branch_id: branchId, deleted_at: null } });
        await tx.work_locations.create({ data: { ...saved, id: copyId, branch_id: branchId, created_at: new Date(), is_default: existing === 0 && saved.status !== 'disabled' } });
        await saveAutoCheckout(tx, copyId, { auto_checkout_time: settingsMap.get(`site_auto_checkout_time_${siteId}`) || '18:00:00', is_auto_checkout_enabled: settingsMap.get(`site_auto_checkout_enabled_${siteId}`) !== 'false' });
        ids.push(copyId);
      }
      await audit(tx, req, receipt, 'updated', ids, site.branch_id, siteChanges(site, saved));
      return ids;
    }, { timeout: 10000 });
    invalidateSites();
    return res.json({ success: true, data: { id: siteId, ids: siteIds } });
  } catch (error) { next(error); }
});

router.put('/work-sites/:id/default', async (req, res, next) => {
  try {
    const access = await companyAccess(req);
    const siteId = id(req.params.id);
    const receipt = requestReceipt(req, { action: 'default', site_id: siteId });
    await prisma.$transaction(async (tx) => {
      await lockWrites(tx);
      const site = await currentSite(tx, access, siteId);
      if (await priorReceipt(tx, receipt)) return;
      if (site.status !== 'active') throw new ConflictError('Enable the site before making it the default');
      await tx.work_locations.updateMany({ where: { branch_id: site.branch_id, deleted_at: null, is_default: true }, data: { is_default: false } });
      await tx.work_locations.update({ where: { id: siteId }, data: { is_default: true } });
      await audit(tx, req, receipt, 'updated', [siteId], site.branch_id);
    }, { timeout: 10000 });
    invalidateSites();
    return res.json({ success: true, data: { id: siteId } });
  } catch (error) { next(error); }
});

router.delete('/work-sites/:id', async (req, res, next) => {
  try {
    const access = await companyAccess(req);
    const siteId = id(req.params.id);
    const receipt = requestReceipt(req, { action: 'delete', site_id: siteId });
    await prisma.$transaction(async (tx) => {
      await lockWrites(tx);
      const site = await tx.work_locations.findFirst({ where: { id: siteId, branches: { deleted_at: null } } });
      if (!site) throw new NotFoundError('Work site not found');
      assertRecordAccess(access, { branchId: site.branch_id }, { allowOwn: false });
      if (await priorReceipt(tx, receipt)) return;
      if (site.deleted_at) throw new NotFoundError('Work site not found');
      await tx.work_locations.updateMany({ where: { id: siteId, deleted_at: null }, data: { deleted_at: new Date(), is_default: false } });
      await audit(tx, req, receipt, 'deleted', [siteId], site.branch_id);
    }, { timeout: 10000 });
    invalidateSites();
    return res.json({ success: true, data: { id: siteId } });
  } catch (error) { next(error); }
});

export const organizationWorkSiteRoutes = router;
