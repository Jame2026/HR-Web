import { Router, type Request } from 'express';
import { z } from 'zod';
import { organizationDataService } from '../services/organization-data.service.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { cacheService } from '../../../services/cache.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

const router = Router();
router.use(authenticate);
async function requireCompanyOrganizationAccess(req: Request) {
  await requireModuleAccess(req, 'branches');
  const assignment = await organizationDataService.findFirst('user_role_assignments', { where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] }, select: { app_roles: { select: { branch_id: true, is_admin: true, allowed_modules: true } } }, orderBy: { updated_at: 'desc' } });
  const role = assignment?.app_roles;
  if (!role || role.branch_id || !(role.is_admin || role.allowed_modules.includes('*') || role.allowed_modules.includes('branches') || role.allowed_modules.includes('organization'))) throw new ForbiddenError('Company-wide organization access is required');
}
function validId(id: string) {
  if (!z.uuid().safeParse(id).success) {
    throw new ValidationError('Invalid record ID');
  }
  return id;
}
function organizationAudit(req: Request, entityType: string, description: string) { return { actorName: req.user?.email || req.user!.id, actorRole: req.user?.role || 'Staff', entityType, description }; }
const employeeLevelSchema = z.object({
  name: z.string().trim().min(1).max(200),
  remark: z.string().trim().max(2000).nullable().optional(),
  status: z.enum(['active', 'disabled']).default('active'),
  sort_order: z.number().int().min(0).max(100000).optional().default(0),
}).strict();
const createEmployeeLevelSchema = employeeLevelSchema;
const updateEmployeeLevelSchema = employeeLevelSchema.partial().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
function invalidateEmployeeLevels() {
  cacheService.invalidatePrefix('ref:employee-levels');
  cacheService.invalidatePrefix('http:');
}

router.get('/employee-levels', async (_req, res, next) => {
  try {
    const rows = await organizationDataService.findMany('employee_levels', {
      where: { deleted_at: null },
      select: { id: true, name: true, remark: true, status: true, sort_order: true, branch_id: true, created_at: true, updated_at: true },
      orderBy: [{ sort_order: 'asc' }, { name: 'asc' }],
    });
    return res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.post('/employee-levels', validateBody(createEmployeeLevelSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await organizationDataService.createWithAudit('employee_levels', { name: req.body.name, remark: req.body.remark, status: req.body.status ?? 'active', sort_order: req.body.sort_order ?? 0, branch_id: null }, organizationAudit(req, 'employee_level', 'Created employee level'));
    invalidateEmployeeLevels();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.patch('/employee-levels/:id', validateBody(updateEmployeeLevelSchema), async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    const row = await organizationDataService.updateWithAudit('employee_levels', id, {
          ...(req.body.name !== undefined ? { name: req.body.name } : {}),
          ...(req.body.remark !== undefined ? { remark: req.body.remark } : {}),
          ...(req.body.status !== undefined ? { status: req.body.status } : {}),
          ...(req.body.sort_order !== undefined ? { sort_order: req.body.sort_order } : {}),
          updated_at: new Date(),
        }, 'Employee level not found', organizationAudit(req, 'employee_level', 'Updated employee level'));
    invalidateEmployeeLevels();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});


router.delete('/employee-levels/:id', async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    await organizationDataService.softDeleteWithAudit('employee_levels', id, 'Employee level not found', organizationAudit(req, 'employee_level', 'Deleted employee level'));
    invalidateEmployeeLevels();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});


export const organizationCatalogController = router;
