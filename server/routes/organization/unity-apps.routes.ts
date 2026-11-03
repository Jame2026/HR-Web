import { createHash } from 'node:crypto';
import { Router, type Request } from 'express';
import { z } from 'zod';
import type { Prisma } from '@prisma/client';
import { asyncHandler } from '../../utils/async-handler.js';
import { prisma } from '../../config/database.js';
import { employeeScopeWhere, requireModuleAccess } from '../../middleware/guards/module-access.middleware.js';
import { projectEmployee } from '../../services/employee-projection.js';
import { validateBody } from '../../middleware/validation.middleware.js';
import { routeParam } from '../../utils/route-param.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../utils/http-error.js';

const router = Router();

// Keep the numeric IDs expected by the existing Unity client without losing bigint precision.
function toClientUnityId(id: bigint): number {
  const value = Number(id);
  if (!Number.isSafeInteger(value)) throw new Error('Unity ID exceeds the supported client range');
  return value;
}

router.get('/unity-apps', asyncHandler(async (req, res) => {
  const access = await requireModuleAccess(req, 'unity-apps');
  const employeeWhere = { deleted_at: null, ...employeeScopeWhere(access) };
  const companyWide = access.global || !access.branchId;
  const [apps, accesses, usageLogs] = await Promise.all([
    prisma.unity_apps.findMany({ where: { deleted_at: null }, orderBy: { name: 'asc' } }),
    prisma.app_access.findMany({
      where: { is_active: true, unity_apps: { deleted_at: null }, employees: employeeWhere },
      include: {
        employees: {
          select: { first_name: true, last_name: true, role: true, department: true, avatar_url: true },
        },
      },
    }),
    prisma.app_usage_logs.findMany({
      where: {
        unity_apps: { deleted_at: null },
        ...(companyWide
          ? { OR: [{ employee_id: null }, { employees: employeeWhere }] }
          : { employees: employeeWhere }),
      },
      include: {
        unity_apps: { select: { name: true, icon: true, color: true } },
        employees: { select: { first_name: true, last_name: true, avatar_url: true } },
      },
      orderBy: [{ logged_at: 'desc' }, { id: 'desc' }],
      take: 100,
    }),
  ]);
  return res.json({
    success: true,
    data: {
      apps: apps.map((row) => ({
        ...row,
        id: toClientUnityId(row.id),
        monthly_cost: row.monthly_cost == null ? null : Number(row.monthly_cost),
      })),
      accesses: accesses.map((row) => ({
        ...row,
        id: toClientUnityId(row.id),
        app_id: toClientUnityId(row.app_id),
        employees: projectEmployee(row.employees, false),
      })),
      usageLogs: usageLogs.map((row) => ({
        ...row,
        id: toClientUnityId(row.id),
        app_id: toClientUnityId(row.app_id),
        employees: row.employees ? projectEmployee(row.employees, false) : null,
      })),
    },
  });
}));

const unityGrantSchema = z.object({
  employee_ids: z.array(z.string().uuid()).min(1).max(100),
  access_level: z.enum(['user', 'admin', 'viewer']),
}).strict();

function parseUnityId(id: string): bigint {
  if (!/^[1-9]\d{0,15}$/.test(id) || !Number.isSafeInteger(Number(id))) throw new ValidationError('Invalid Unity ID');
  return BigInt(id);
}

// Durable receipts share the audit transaction with the mutation. A lost HTTP response
// can be retried without duplicating grants or reapplying a subsequently revoked grant.
function createAccessReceipt(req: Request, input: object) {
  const parsed = z.string().uuid().safeParse(req.get('Idempotency-Key'));
  if (!parsed.success) throw new ValidationError('Provide a UUID Idempotency-Key header');
  const digest = createHash('sha256').update(`${req.user!.id}:unity-access:${parsed.data.toLowerCase()}`).digest('hex');
  const id = `${digest.slice(0, 8)}-${digest.slice(8, 12)}-4${digest.slice(13, 16)}-8${digest.slice(17, 20)}-${digest.slice(20, 32)}`;
  const hash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
  return { id, hash };
}


async function isReplayedAccessRequest(
  tx: Prisma.TransactionClient,
  receipt: ReturnType<typeof createAccessReceipt>,
): Promise<boolean> {
  const previous = await tx.audit_logs.findFirst({
    where: { entity_type: 'unity_access_request', entity_id: receipt.id },
    select: { metadata: true },
  });
  if (!previous) return false;

  const metadata = previous.metadata;
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)
    || metadata.request_hash !== receipt.hash) {
    throw new ConflictError('This Idempotency-Key was already used for another request');
  }
  return true;
}

router.put('/unity-apps/:appId/access', validateBody(unityGrantSchema), asyncHandler(async (req, res) => {
  const appId = parseUnityId(routeParam(req.params.appId));
  const access = await requireModuleAccess(req, 'unity-apps');
  const input = unityGrantSchema.parse(req.body);
  const employeeIds = [...new Set(input.employee_ids)].sort();
  const receipt = createAccessReceipt(req, { action: 'grant', app_id: String(appId), employee_ids: employeeIds, access_level: input.access_level });
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${receipt.id}, 0))`;
    const apps = await tx.$queryRaw<Array<{ id: bigint }>>`SELECT id FROM public.unity_apps WHERE id = ${appId} AND deleted_at IS NULL FOR UPDATE`;
    if (!apps.length) throw new NotFoundError('App not found');
    const employees = await tx.employees.findMany({ where: { AND: [{ id: { in: employeeIds }, deleted_at: null }, employeeScopeWhere(access)] }, select: { id: true } });
    if (employees.length !== employeeIds.length) throw new ForbiddenError('One or more employees are unavailable or outside your scope');
    if (await isReplayedAccessRequest(tx, receipt)) return;
    for (const employeeId of employeeIds) {
      const existing = await tx.app_access.findFirst({ where: { app_id: appId, employee_id: employeeId, is_active: true }, select: { id: true, access_level: true } });
      if (existing) {
        if (existing.access_level !== input.access_level) throw new ConflictError('Employee already has another access level; revoke it before granting a new level');
        continue;
      }
      await tx.app_access.create({ data: { app_id: appId, employee_id: employeeId, access_level: input.access_level, granted_by: req.user!.email || req.user!.id } });
    }
    await tx.audit_logs.create({ data: { module: 'unity-apps', action: 'created', entity_type: 'unity_access_request', entity_id: receipt.id,
      actor_name: req.user!.email || req.user!.id, actor_role: req.user!.role || 'Staff', description: 'Granted Unity app access',
      metadata: { request_hash: receipt.hash, actor_id: req.user!.id, app_id: String(appId), employee_ids: employeeIds, access_level: input.access_level } } });
  }, { timeout: 10000 });
  return res.json({ success: true, data: { employee_ids: employeeIds } });
}));

router.delete('/unity-apps/:appId/access/:accessId', asyncHandler(async (req, res) => {
  const appId = parseUnityId(routeParam(req.params.appId));
  const accessId = parseUnityId(routeParam(req.params.accessId));
  const access = await requireModuleAccess(req, 'unity-apps');
  const receipt = createAccessReceipt(req, { action: 'revoke', app_id: String(appId), access_id: String(accessId) });
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${receipt.id}, 0))`;
    const apps = await tx.$queryRaw<Array<{ id: bigint }>>`SELECT id FROM public.unity_apps WHERE id = ${appId} AND deleted_at IS NULL FOR UPDATE`;
    if (!apps.length) throw new NotFoundError('App not found');
    const row = await tx.app_access.findFirst({ where: { id: accessId, app_id: appId, employees: { deleted_at: null, ...employeeScopeWhere(access) } }, select: { id: true, employee_id: true } });
    if (!row) throw new NotFoundError('App access not found');
    if (await isReplayedAccessRequest(tx, receipt)) return;
    await tx.app_access.updateMany({ where: { app_id: appId, employee_id: row.employee_id, is_active: true }, data: { is_active: false } });
    await tx.audit_logs.create({ data: { module: 'unity-apps', action: 'updated', entity_type: 'unity_access_request', entity_id: receipt.id,
      actor_name: req.user!.email || req.user!.id, actor_role: req.user!.role || 'Staff', description: 'Revoked Unity app access',
      metadata: { request_hash: receipt.hash, actor_id: req.user!.id, app_id: String(appId), access_id: String(accessId), employee_id: row.employee_id } } });
  }, { timeout: 10000 });
  return res.json({ success: true, data: { id: toClientUnityId(accessId) } });
}));

export const unityAppRoutes = router;
