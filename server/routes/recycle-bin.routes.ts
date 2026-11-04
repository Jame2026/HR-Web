<<<<<<< HEAD
import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { recycleBinController } from '../controllers/recycle-bin.controller.js';

/** Recycle-bin listing, restore, and permanent-delete endpoints. */
const router = Router();
router.use(authenticate);
router.get('/', recycleBinController.list);
router.post('/:table/:id/restore', recycleBinController.restore);
router.delete('/:table/:id', recycleBinController.purge);

export const recycleBinRoutes = router;
=======
import { routeParam } from '../utils/route-param.js';
import { Router, type Request } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { adminAuthService } from '../services/admin-auth.service.js';
import { resolveModuleAccess, type ModuleRole } from '../services/module-access-policy.js';
import { BIN_TABLES, binScopeWhere, canPurge, isBinTable, type BinTable } from '../services/recycle-bin-registry.js';
import { isBranchAdmin } from '../services/role-grant-policy.js';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../utils/http-error.js';

/**
 * Recycle Bin, mounted at /recycle-bin.
 * GET  /                         soft-deleted rows the caller may see, grouped by table
 * POST /:table/:id/restore       clear deleted_at (module + branch access)
 * DELETE /:table/:id             permanent delete of a soft-deleted row (global admin, or branch admin in their branch)
 */
const router = Router();
router.use(authenticate);

type Delegate = {
  findMany(args: unknown): Promise<any[]>;
  findFirst(args: unknown): Promise<any>;
  updateMany(args: unknown): Promise<{ count: number }>;
  deleteMany(args: unknown): Promise<{ count: number }>;
};
type Tx = Prisma.TransactionClient;
const delegate = (client: Tx | typeof prisma, table: string) => (client as unknown as Record<string, Delegate>)[table];

/** BigInt ids cannot be JSON-serialized. */
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? Number(v) : v)));
/** Rows deleted together with a parent (same cascade) are within this window of the parent's deleted_at. */
const CASCADE_WINDOW_MS = 60_000;

type CallerRole = ModuleRole & { name: string | null };
async function callerRole(req: Request): Promise<CallerRole | null> {
  if (!req.user?.id) throw new UnauthorizedError();
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, OR: [{ user_id: req.user.id }, ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { name: true, branch_id: true, is_admin: true, allowed_modules: true } } },
    orderBy: { updated_at: 'desc' },
  });
  return assignment?.app_roles ?? null;
}
const accessFor = (req: Request, role: CallerRole | null, table: BinTable) =>
  resolveModuleAccess(role, table.module, { employeeId: req.user?.employeeId, branchId: req.user?.branchId });
const actor = (req: Request) => req.user?.email || req.user?.id || 'Unknown';

function parseTarget(req: Request) {
  const table = routeParam(req.params.table);
  const id = routeParam(req.params.id);
  if (!isBinTable(table)) throw new NotFoundError('Unknown recycle bin table');
  const config = BIN_TABLES[table];
  if (config.bigintId) {
    if (!/^\d{1,18}$/.test(id)) throw new ValidationError('Invalid ID');
    return { table, config, id: BigInt(id) as bigint | string };
  }
  const uuid = z.string().uuid().safeParse(id);
  if (!uuid.success) throw new ValidationError('Invalid ID');
  return { table, config, id: uuid.data as bigint | string };
}

/** Loads the soft-deleted row the caller may act on, or throws 404 (out of scope looks the same as missing). */
async function loadTarget(req: Request) {
  const target = parseTarget(req);
  const role = await callerRole(req);
  const access = accessFor(req, role, target.config);
  const where = binScopeWhere(target.config, access);
  if (!where) throw new ForbiddenError('Access to this recycle bin item is not permitted');
  const row = await delegate(prisma, target.table).findFirst({ where: { AND: [where, { id: target.id }] }, select: { id: true, deleted_at: true } });
  if (!row) throw new NotFoundError('Item not found in the recycle bin');
  return { ...target, role, access, deletedAt: row.deleted_at as Date };
}

async function audit(tx: Tx, req: Request, action: string, table: string, id: bigint | string) {
  await tx.audit_logs.create({ data: {
    module: 'recycle-bin', action, entity_type: table, entity_id: String(id), actor_name: actor(req),
    actor_role: req.user?.role || 'Staff', description: `${action === 'restored' ? 'Restored' : 'Permanently deleted'} ${table} ${id}`,
  } });
}

router.get('/', async (req, res, next) => {
  try {
    const branch = z.string().uuid().optional().safeParse(typeof req.query.branchId === 'string' && req.query.branchId ? req.query.branchId : undefined);
    if (!branch.success) throw new ValidationError('Invalid branchId');
    const role = await callerRole(req);
    const data: Record<string, unknown[]> = {};
    await Promise.all(Object.entries(BIN_TABLES).map(async ([table, config]) => {
      const where = binScopeWhere(config, accessFor(req, role, config), branch.data);
      if (!where) return;
      data[table] = await delegate(prisma, table).findMany({ where, select: config.select, orderBy: { deleted_at: 'desc' }, take: 500 });
    }));
    res.json({ success: true, data: plain(data) });
  } catch (error) { next(error); }
});

router.post('/:table/:id/restore', async (req, res, next) => {
  try {
    const target = parseTarget(req);
    if (target.table === 'user_role_assignments') {
      // Same checks as the admin portal (branch admins may restore their own people).
      await adminAuthService.manageRole(req.user!.id, req.user!.email, { action: 'restore_assignment', assignmentId: Number(target.id) });
      return res.json({ success: true, data: { id: Number(target.id) } });
    }
    const item = await loadTarget(req);
    const since = new Date(item.deletedAt.getTime() - CASCADE_WINDOW_MS);
    const cleared = { deleted_at: null, deleted_by: null };
    await prisma.$transaction(async (tx) => {
      await delegate(tx, item.table).updateMany({ where: { id: item.id }, data: item.table === 'branches' ? { ...cleared, status: 'active' } : cleared });
      if (item.table === 'employees') {
        const emp = await tx.employees.findUnique({ where: { id: item.id as string }, select: { email: true } });
        if (emp?.email) await tx.user_role_assignments.updateMany({ where: { email: { equals: emp.email, mode: 'insensitive' }, deleted_at: { gte: since } }, data: cleared });
      }
      if (item.table === 'onboarding_requests') {
        await tx.onboarding_checklist_tasks.updateMany({ where: { onboarding_request_id: item.id as string, deleted_at: { gte: since } }, data: cleared });
      }
      if (item.table === 'branches') {
        // Only what was removed with the branch; people deleted earlier on their own stay deleted.
        const emps = await tx.employees.findMany({ where: { branch_id: item.id as string, deleted_at: { gte: since } }, select: { id: true, email: true } });
        await tx.employees.updateMany({ where: { id: { in: emps.map((e) => e.id) } }, data: { ...cleared, status: 'active' } });
        const emails = emps.map((e) => e.email).filter((e): e is string => Boolean(e));
        if (emails.length) await tx.user_role_assignments.updateMany({ where: { email: { in: emails, mode: 'insensitive' }, deleted_at: { gte: since } }, data: cleared });
        await tx.work_locations.updateMany({ where: { branch_id: item.id as string, deleted_at: { gte: since } }, data: { deleted_at: null } });
      }
      await audit(tx, req, 'restored', item.table, item.id);
    });
    res.json({ success: true, data: { id: item.id } });
  } catch (error) { next(error); }
});

router.delete('/:table/:id', async (req, res, next) => {
  try {
    const target = parseTarget(req);
    if (target.table === 'user_role_assignments') {
      // Deletes the login account too; global admins only, never yourself (enforced by the service).
      await adminAuthService.manageRole(req.user!.id, req.user!.email, { action: 'delete_user_forever', assignmentId: Number(target.id) });
      return res.json({ success: true, data: { id: Number(target.id) } });
    }
    const item = await loadTarget(req);
    if (!canPurge(item.access, item.config, isBranchAdmin(item.role))) {
      throw new ForbiddenError('Only an administrator can permanently delete items');
    }
    try {
      await prisma.$transaction(async (tx) => {
        if (item.table === 'employees') {
          const emp = await tx.employees.findUnique({ where: { id: item.id as string }, select: { email: true } });
          if (emp?.email) await tx.user_role_assignments.deleteMany({ where: { email: { equals: emp.email, mode: 'insensitive' }, deleted_at: { not: null } } });
        }
        if (item.table === 'onboarding_requests') {
          await tx.onboarding_checklist_tasks.deleteMany({ where: { onboarding_request_id: item.id as string } });
          await tx.onboarding_documents.deleteMany({ where: { onboarding_request_id: item.id as string } });
        }
        await delegate(tx, item.table).deleteMany({ where: { id: item.id, deleted_at: { not: null } } });
        await audit(tx, req, 'deleted', item.table, item.id);
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictError('Other records still point to this item; restore it or remove those records first');
      }
      throw error;
    }
    res.json({ success: true, data: { id: item.id } });
  } catch (error) { next(error); }
});

export const recycleBinRoutes = router;
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
