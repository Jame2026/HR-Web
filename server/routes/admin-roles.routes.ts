<<<<<<< HEAD
import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { adminRolesController } from '../controllers/admin-roles.controller.js';

const router = Router();
router.use(authenticate);
router.get('/app-roles', adminRolesController.listRoles);
router.post('/app-roles', adminRolesController.createRole);
router.patch('/app-roles/:id', adminRolesController.updateRole);
router.delete('/app-roles/:id', adminRolesController.deleteRole);
router.get('/assignments', adminRolesController.listAssignments);
router.get('/password-reset-requests', adminRolesController.listPasswordResetRequests);
router.delete('/password-reset-requests/:id', adminRolesController.deletePasswordResetRequest);

export const adminRolesRoutes = router;
=======
import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { parseModelData } from '../services/model-fields.js';
import { isBranchAdmin, isGlobalAdmin, type GrantRole } from '../services/role-grant-policy.js';
import { ForbiddenError, NotFoundError, UnauthorizedError, ValidationError } from '../utils/http-error.js';

/**
 * Role definitions, role assignments (read) and password-reset requests, mounted at /auth/admin.
 * Writing role definitions (including the permission matrix) is global-admin only: a role's
 * allowed_modules decide everyone's access. Assigning roles goes through POST /auth/admin/roles.
 */
const router = Router();
router.use(authenticate);

/** BigInt ids cannot be JSON-serialized. */
const plain = <T,>(value: T): T => JSON.parse(JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? Number(v) : v)));


async function callerRole(req: Request): Promise<GrantRole | null> {
  if (!req.user?.id) throw new UnauthorizedError();
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, OR: [{ user_id: req.user.id }, ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    include: { app_roles: true }, orderBy: { updated_at: 'desc' },
  });
  if (assignment?.app_roles) return assignment.app_roles as unknown as GrantRole;
  if (req.user?.role && /super\s*admin|admin/i.test(req.user.role)) {
    return { name: req.user.role, is_admin: true, branch_id: null, allowed_modules: ['*'] };
  }
  return null;
}
async function requireManager(req: Request) {
  const role = await callerRole(req);
  if (!isGlobalAdmin(role) && !isBranchAdmin(role)) throw new ForbiddenError('Administrator access required');
  return role!;
}
async function requireGlobal(req: Request) {
  const role = await callerRole(req);
  if (!isGlobalAdmin(role)) throw new ForbiddenError('Only a global administrator can change role definitions');
  return role!;
}
const roleId = (raw: string) => {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) throw new ValidationError('Invalid role ID');
  return id;
};
const ROLE_PROTECTED = ['id', 'created_at', 'updated_at'];

router.get('/app-roles', async (req, res, next) => {
  try {
    await requireManager(req);
    res.json({ success: true, data: plain(await prisma.app_roles.findMany({ orderBy: { id: 'asc' } })) });
  } catch (error) { next(error); }
});

router.post('/app-roles', async (req, res, next) => {
  try {
    await requireGlobal(req);
    const { data, errors } = parseModelData('app_roles', req.body, { mode: 'create', protected: ROLE_PROTECTED });
    if (errors.length) throw new ValidationError('Invalid role', { errors });
    res.status(201).json({ success: true, data: plain(await prisma.app_roles.create({ data: data as never })) });
  } catch (error) { next(error); }
});

router.patch('/app-roles/:id', async (req, res, next) => {
  try {
    await requireGlobal(req);
    const id = roleId(req.params.id);
    const { data, errors } = parseModelData('app_roles', req.body, { mode: 'update', protected: ROLE_PROTECTED });
    if (errors.length) throw new ValidationError('Invalid role update', { errors });
    if (!(await prisma.app_roles.findUnique({ where: { id }, select: { id: true } }))) throw new NotFoundError('Role not found');
    res.json({ success: true, data: plain(await prisma.app_roles.update({ where: { id }, data: { ...data, updated_at: new Date() } as never })) });
  } catch (error) { next(error); }
});

router.delete('/app-roles/:id', async (req, res, next) => {
  try {
    const caller = await requireGlobal(req);
    const id = roleId(req.params.id);
    if (caller.id != null && Number(caller.id) === id) throw new ForbiddenError('You cannot delete the role you hold');
    const inUse = await prisma.user_role_assignments.count({ where: { role_id: id, deleted_at: null } });
    if (inUse) throw new ValidationError(`Role is assigned to ${inUse} user(s); reassign them first`);
    await prisma.app_roles.delete({ where: { id } });
    res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

router.get('/assignments', async (req, res, next) => {
  try {
    const role = await requireManager(req);
    // Branch admins see assignments of their own branch roles and of people in their branch.
    const branchEmails = isGlobalAdmin(role) ? [] : (await prisma.employees.findMany({ where: { branch_id: role.branch_id, deleted_at: null, email: { not: null } }, select: { email: true } })).map((e) => e.email!);
    const rows = await prisma.user_role_assignments.findMany({
      where: isGlobalAdmin(role) ? {} : { OR: [{ app_roles: { branch_id: role.branch_id } }, { email: { in: branchEmails, mode: 'insensitive' } }] },
      include: { app_roles: { select: { id: true, name: true, color: true, is_admin: true, branch_id: true, work_location_id: true } } },
      orderBy: { created_at: 'desc' }, take: 5000,
    });
    res.json({ success: true, data: plain(rows) });
  } catch (error) { next(error); }
});

router.get('/password-reset-requests', async (req, res, next) => {
  try {
    await requireManager(req);
    const rows = await prisma.password_reset_requests.findMany({
      where: { deleted_at: null }, orderBy: { requested_at: 'desc' }, take: 50,
      select: { id: true, email: true, status: true, requested_at: true, acted_at: true },
    });
    res.json({ success: true, data: plain(rows) });
  } catch (error) { next(error); }
});

router.delete('/password-reset-requests/:id', async (req, res, next) => {
  try {
    await requireManager(req);
    const id = z.string().uuid().safeParse(req.params.id);
    if (!id.success) throw new ValidationError('Invalid request ID');
    const { count } = await prisma.password_reset_requests.updateMany({ where: { id: id.data, deleted_at: null }, data: { deleted_at: new Date(), deleted_by: req.user?.email || req.user?.id || null } });
    if (!count) throw new NotFoundError('Request not found');
    res.json({ success: true, data: { id: id.data } });
  } catch (error) { next(error); }
});

export const adminRolesRoutes = router;
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0
