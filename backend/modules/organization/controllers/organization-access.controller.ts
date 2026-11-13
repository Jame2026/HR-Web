import { createHash } from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import { organizationDataService } from '../services/organization-data.service.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { employeeScopeWhere, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { projectEmployee } from '../../employees/mappers/employee-projection.js';
import { serializeModelRow } from '../../../services/model-fields.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { ValidationError } from '../../../utils/http-error.js';

const router = Router();
router.use(authenticate);
// Keep the numeric IDs expected by the existing Unity client without losing bigint precision.
function unityId(id: bigint): number {
  const value = Number(id);
  if (!Number.isSafeInteger(value)) throw new Error('Unity ID exceeds the supported client range');
  return value;
}

router.get('/unity-apps', async (req, res, next) => {
  try {
    const access = await requireModuleAccess(req, 'unity-apps');
    const employeeWhere = { deleted_at: null, ...employeeScopeWhere(access) };
    const companyWide = access.global || !access.branchId;
    const [apps, accesses, usageLogs] = await Promise.all([
      organizationDataService.findMany('unity_apps', { where: { deleted_at: null }, orderBy: { name: 'asc' } }),
      organizationDataService.findMany('app_access', {
        where: { is_active: true, unity_apps: { deleted_at: null }, employees: employeeWhere },
        include: { employees: { select: { first_name: true, last_name: true, role: true, department: true, avatar_url: true } } },
      }),
      organizationDataService.findMany('app_usage_logs', {
        where: { unity_apps: { deleted_at: null }, ...(companyWide
          ? { OR: [{ employee_id: null }, { employees: employeeWhere }] }
          : { employees: employeeWhere }) },
        include: { unity_apps: { select: { name: true, icon: true, color: true } }, employees: { select: { first_name: true, last_name: true, avatar_url: true } } },
        orderBy: [{ logged_at: 'desc' }, { id: 'desc' }], take: 100,
      }),
    ]);
    return res.json({ success: true, data: {
      apps: apps.map((row) => ({ ...row, id: unityId(row.id), monthly_cost: row.monthly_cost == null ? null : Number(row.monthly_cost) })),
      accesses: accesses.map((row) => ({ ...row, id: unityId(row.id), app_id: unityId(row.app_id), employees: projectEmployee(row.employees, false) })),
      usageLogs: usageLogs.map((row) => ({ ...row, id: unityId(row.id), app_id: unityId(row.app_id), employees: row.employees ? projectEmployee(row.employees, false) : null })),
    } });
  } catch (error) { next(error); }
});

// Branch summaries expose aggregates, never employee rows or unrelated settings.
router.get('/branches', async (req, res, next) => {
  try {
    const access = await requireModuleAccess(req, 'branches');
    const branches = await organizationDataService.findMany('branches', {
      where: { deleted_at: null, ...(!access.global && access.branchId ? { id: access.branchId } : {}) },
      orderBy: { name: 'asc' },
    });
    const branchIds = branches.map((branch) => branch.id);
    const [employeeCounts, devices, profiles] = branchIds.length ? await Promise.all([
      organizationDataService.groupBy('employees', { by: ['branch_id'], where: { deleted_at: null, branch_id: { in: branchIds } }, _count: { _all: true } }),
      organizationDataService.findMany('biometric_devices', { where: { branch_id: { in: branchIds } }, select: { branch_id: true }, distinct: ['branch_id'] }),
      organizationDataService.findMany('system_settings', { where: { key: { in: branchIds.map((id) => `bu_profile_${id}`) } }, select: { key: true, value: true } }),
    ]) : [[], [], []];
    const countsByBranch = new Map(employeeCounts.map((row) => [row.branch_id, row._count._all]));
    return res.json({ success: true, data: {
      branches: branches.map((branch) => ({ ...serializeModelRow('branches', branch), employee_count: countsByBranch.get(branch.id) || 0 })),
      employeeCounts: employeeCounts.map((row) => ({ branch_id: row.branch_id, count: row._count._all })),
      deviceBranchIds: devices.map((device) => device.branch_id),
      profiles,
    } });
  } catch (error) { next(error); }
});

const unityGrantSchema = z.object({
  employee_ids: z.array(z.uuid()).min(1).max(100),
  access_level: z.enum(['user', 'admin', 'viewer']),
}).strict();

function validUnityId(id: string): bigint {
  if (!/^[1-9]\d{0,15}$/.test(id) || !Number.isSafeInteger(Number(id))) throw new ValidationError('Invalid Unity ID');
  return BigInt(id);
}

// Durable receipts share the audit transaction with the mutation. A lost HTTP response
// can be retried without duplicating grants or reapplying a subsequently revoked grant.
function unityReceipt(req: Request, input: object) {
  const parsed = z.uuid().safeParse(req.get('Idempotency-Key'));
  if (!parsed.success) throw new ValidationError('Provide a UUID Idempotency-Key header');
  const digest = createHash('sha256').update(`${req.user!.id}:unity-access:${parsed.data.toLowerCase()}`).digest('hex');
  const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
  const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  return { id, hash };
}

router.put('/unity-apps/:appId/access', validateBody(unityGrantSchema), async (req, res, next) => {
  try {
    const appId = validUnityId((req.params.appId as string));
    const access = await requireModuleAccess(req, 'unity-apps');
    const input = unityGrantSchema.parse(req.body);
    const employeeIds = [...new Set(input.employee_ids)].sort((a, b) => {
      if (a === b) return 0;
      return a < b ? -1 : 1;
    });
    const receipt = unityReceipt(req, { action: 'grant', app_id: String(appId), employee_ids: employeeIds, access_level: input.access_level });
    await organizationDataService.grantUnityAccess({
      receiptId: receipt.id, requestHash: receipt.hash, appId, employeeIds, employeeScope: employeeScopeWhere(access),
      accessLevel: input.access_level, actorId: req.user!.id, actorName: req.user!.email || req.user!.id, actorRole: req.user!.role || 'Staff',
    });
    return res.json({ success: true, data: { employee_ids: employeeIds } });
  } catch (error) { next(error); }
});

router.delete('/unity-apps/:appId/access/:accessId', async (req, res, next) => {
  try {
    const appId = validUnityId((req.params.appId as string));
    const accessId = validUnityId((req.params.accessId as string));
    const access = await requireModuleAccess(req, 'unity-apps');
    const receipt = unityReceipt(req, { action: 'revoke', app_id: String(appId), access_id: String(accessId) });
    await organizationDataService.revokeUnityAccess({
      receiptId: receipt.id, requestHash: receipt.hash, appId, accessId, employeeScope: employeeScopeWhere(access),
      actorId: req.user!.id, actorName: req.user!.email || req.user!.id, actorRole: req.user!.role || 'Staff',
    });
    return res.json({ success: true, data: { id: unityId(accessId) } });
  } catch (error) { next(error); }
});

export const organizationAccessController = router;
