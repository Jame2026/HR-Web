import { Router, type Request } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { cacheService } from '../services/cache.service.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';

const router = Router();
router.use(authenticate);
const fields = {
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().max(100).nullable(),
  head_of_division_id: z.string().uuid().nullable(),
  head_of_division_name: z.string().trim().max(200).nullable(),
  status: z.enum(['active', 'disabled']),
};
const createSchema = z.object(fields).strict();
const updateSchema = z.object(fields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const departmentFields = {
  name: z.string().trim().min(1).max(200),
  parent_department_id: z.string().uuid().nullable(),
  parent_department_name: z.string().trim().max(200).nullable(),
  head_of_department_id: z.string().uuid().nullable(),
  head_of_department_name: z.string().trim().max(200).nullable(),
  sort_order: z.number().int().min(0).max(100000),
  status: z.enum(['active', 'disabled']),
};
const createDepartmentSchema = z.object(departmentFields).strict();
const updateDepartmentSchema = z.object(departmentFields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');

async function requireCompanyOrganizationAccess(req: Request) {
  await requireModuleAccess(req, 'branches');
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' },
  });
  const role = assignment?.app_roles;
  if (!role || role.branch_id || !(role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('branches'))) {
    throw new ForbiddenError('Company-wide organization access is required');
  }
}
function validId(id: string) {
  if (!z.string().uuid().safeParse(id).success) throw new ValidationError('Invalid division ID');
  return id;
}
function invalidate() {
  cacheService.invalidatePrefix('ref:divisions');
  cacheService.invalidatePrefix('http:');
}
function validateDepartmentParent(parentId: string | null | undefined, id?: string) {
  if (parentId && parentId === id) throw new ValidationError('A department cannot be its own parent');
}
function invalidateDepartments() {
  cacheService.invalidatePrefix('ref:departments');
  cacheService.invalidatePrefix('http:');
}

router.post('/departments', validateBody(createDepartmentSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    validateDepartmentParent(req.body.parent_department_id);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.departments.create({ data: { ...req.body, branch_id: null } });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'department', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created department' } });
      return item;
    });
    invalidateDepartments();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.patch('/departments/:id', validateBody(updateDepartmentSchema), async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    validateDepartmentParent(req.body.parent_department_id, id);
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.departments.updateMany({ where: { id, deleted_at: null }, data: { ...req.body, updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Department not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: 'department', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated department' } });
      return tx.departments.findUniqueOrThrow({ where: { id } });
    });
    invalidateDepartments();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/departments/:id', async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.departments.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Department not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'department', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted department' } });
    });
    invalidateDepartments();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

router.post('/divisions', validateBody(createSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const item = await tx.divisions.create({ data: {
        name: req.body.name, code: req.body.code, head_of_division_id: req.body.head_of_division_id,
        head_of_division_name: req.body.head_of_division_name, status: req.body.status, branch_id: null,
      } });
      await tx.audit_logs.create({ data: { module: 'branches', action: 'created', entity_type: 'division', entity_id: item.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Created division' } });
      return item;
    });
    invalidate();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.patch('/divisions/:id', validateBody(updateSchema), async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    const row = await prisma.$transaction(async (tx) => {
      const result = await tx.divisions.updateMany({ where: { id, deleted_at: null }, data: {
        name: req.body.name, code: req.body.code, head_of_division_id: req.body.head_of_division_id,
        head_of_division_name: req.body.head_of_division_name, status: req.body.status, updated_at: new Date(),
      } });
      if (!result.count) throw new NotFoundError('Division not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'updated', entity_type: 'division', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Updated division' } });
      return tx.divisions.findUniqueOrThrow({ where: { id } });
    });
    invalidate();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/divisions/:id', async (req, res, next) => {
  try {
    const id = validId(req.params.id);
    await requireCompanyOrganizationAccess(req);
    await prisma.$transaction(async (tx) => {
      const result = await tx.divisions.updateMany({ where: { id, deleted_at: null }, data: { deleted_at: new Date(), updated_at: new Date() } });
      if (!result.count) throw new NotFoundError('Division not found');
      await tx.audit_logs.create({ data: { module: 'branches', action: 'deleted', entity_type: 'division', entity_id: id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff', description: 'Deleted division' } });
    });
    invalidate();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

export const organizationRoutes = router;
