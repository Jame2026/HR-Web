import { Router, type Request } from 'express';
import { z } from 'zod';
import { organizationDataService } from '../services/organization-data.service.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { cacheService } from '../../../services/cache.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { assertDepartmentParent, resolveHead } from '../policies/organization-structure-policy.js';

const router = Router();
router.use(authenticate);const fields = {
  name: z.string().trim().min(1).max(200),
  code: z.string().trim().max(100).nullable(),
  head_of_division_id: z.uuid().nullable(),
  head_of_division_name: z.string().trim().max(200).nullable(),
  status: z.enum(['active', 'disabled']),
};
const createSchema = z.object(fields).strict();
const updateSchema = z.object(fields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const departmentFields = {
  name: z.string().trim().min(1).max(200),
  parent_department_id: z.uuid().nullable(),
  parent_department_name: z.string().trim().max(200).nullable(),
  head_of_department_id: z.uuid().nullable(),
  head_of_department_name: z.string().trim().max(200).nullable(),
  sort_order: z.number().int().min(0).max(100000),
  status: z.enum(['active', 'disabled']),
};
const createDepartmentSchema = z.object(departmentFields).strict();
const updateDepartmentSchema = z.object(departmentFields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
async function requireCompanyOrganizationAccess(req: Request) {
  await requireModuleAccess(req, 'branches');
  const assignment = await organizationDataService.findFirst('user_role_assignments', {
    where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' },
  });
  const role = assignment?.app_roles;
  if (!role || role.branch_id || !(role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('branches') || role.allowed_modules.includes('organization'))) {
    throw new ForbiddenError('Company-wide organization access is required');
  }
}
function validId(id: string) {
  if (!z.uuid().safeParse(id).success) throw new ValidationError('Invalid record ID');
  return id;
}
function invalidate() {
  cacheService.invalidatePrefix('ref:divisions');
  cacheService.invalidatePrefix('http:');
}
function headFields(prefix: 'department' | 'division', head: { id?: string | null; name?: string | null }) {
  return {
    ...(head.id === undefined ? {} : { [`head_of_${prefix}_id`]: head.id }),
    ...(head.name === undefined ? {} : { [`head_of_${prefix}_name`]: head.name }),
  };
}
function invalidateDepartments() {
  cacheService.invalidatePrefix('ref:departments');
  cacheService.invalidatePrefix('http:');
}
function invalidatePositions() {
  cacheService.invalidatePrefix('ref:positions');
  cacheService.invalidatePrefix('http:');
}
function organizationAudit(req: Request, entityType: string, description: string) {
  return { actorName: req.user?.email || req.user!.id, actorRole: req.user?.role || 'Staff', entityType, description };
}

router.post('/departments', validateBody(createDepartmentSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    await assertDepartmentParent(req.body.parent_department_id);
    const head = await resolveHead({ id: req.body.head_of_department_id, name: req.body.head_of_department_name });
    const row = await organizationDataService.createWithAudit('departments', { ...req.body, ...headFields('department', head), branch_id: null }, organizationAudit(req, 'department', 'Created department'));
    invalidateDepartments();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.put('/departments/:id', validateBody(updateDepartmentSchema), async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    await assertDepartmentParent(req.body.parent_department_id, id);
    const current = await organizationDataService.findFirst('departments', { where: { id, deleted_at: null }, select: { head_of_department_id: true } });
    const head = await resolveHead({ id: req.body.head_of_department_id, name: req.body.head_of_department_name }, current?.head_of_department_id);
    const row = await organizationDataService.updateWithAudit('departments', id, { ...req.body, ...headFields('department', head), updated_at: new Date() }, 'Department not found', organizationAudit(req, 'department', 'Updated department'));
    invalidateDepartments();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/departments/:id', async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    await organizationDataService.softDeleteWithAudit('departments', id, 'Department not found', organizationAudit(req, 'department', 'Deleted department'));
    invalidateDepartments();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

router.post('/divisions', validateBody(createSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const head = await resolveHead({ id: req.body.head_of_division_id, name: req.body.head_of_division_name });
    const row = await organizationDataService.createWithAudit('divisions', {
        name: req.body.name, code: req.body.code, head_of_division_id: head.id ?? null,
        head_of_division_name: head.name ?? null, status: req.body.status, branch_id: null,
      }, organizationAudit(req, 'division', 'Created division'));
    invalidate();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.put('/divisions/:id', validateBody(updateSchema), async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    const current = await organizationDataService.findFirst('divisions', { where: { id, deleted_at: null }, select: { head_of_division_id: true } });
    const head = await resolveHead({ id: req.body.head_of_division_id, name: req.body.head_of_division_name }, current?.head_of_division_id);
    const row = await organizationDataService.updateWithAudit('divisions', id, {
        name: req.body.name, code: req.body.code, ...headFields('division', head), status: req.body.status, updated_at: new Date(),
      }, 'Division not found', organizationAudit(req, 'division', 'Updated division'));
    invalidate();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.delete('/divisions/:id', async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    await organizationDataService.softDeleteWithAudit(
      'divisions',
      id,
      'Division not found',
      organizationAudit(req, 'division', 'Deleted division'),
      { idempotent: true },
    );
    invalidate();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

export const organizationStructureController = router;
