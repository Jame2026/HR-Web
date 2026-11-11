import { Router, type Request } from 'express';
import { z } from 'zod';
import { organizationDataService } from '../services/organization-data.service.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { cacheService } from '../../../services/cache.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
const router = Router();
router.use(authenticate);const positionFields = {
  name: z.string().trim().min(1).max(200),
  tax_position: z.string().trim().max(200).nullable(),
  status: z.enum(['active', 'disabled']),
  sort_order: z.number().int().min(0).max(100000),
};
const createPositionSchema = z.object(positionFields).strict();
const updatePositionSchema = z.object(positionFields).partial().strict().refine((value) => Object.keys(value).length > 0, 'Provide a field to update');
const importPositionsSchema = z.object({ positions: z.array(createPositionSchema).min(1).max(100) }).strict();
const bulkDeletePositionsSchema = z.object({ ids: z.array(z.string().uuid()).min(1).max(100) }).strict();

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
  if (!z.string().uuid().safeParse(id).success) throw new ValidationError('Invalid record ID');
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
function invalidatePositions() {
  cacheService.invalidatePrefix('ref:positions');
  cacheService.invalidatePrefix('http:');
}
function organizationAudit(req: Request, entityType: string, description: string) {
  return { actorName: req.user?.email || req.user!.id, actorRole: req.user?.role || 'Staff', entityType, description };
}

router.post('/positions', validateBody(createPositionSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const row = await organizationDataService.createWithAudit('positions', { ...req.body, branch_id: null }, organizationAudit(req, 'position', 'Created position'));
    invalidatePositions();
    return res.status(201).json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.post('/positions/bulk', validateBody(importPositionsSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const rows = await organizationDataService.createManyPositions(req.body.positions, req.user?.email || req.user!.id, req.user?.role || 'Staff');
    invalidatePositions();
    return res.status(201).json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.patch('/positions/:id', validateBody(updatePositionSchema), async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    const row = await organizationDataService.updateWithAudit('positions', id, { ...req.body, updated_at: new Date() }, 'Position not found', organizationAudit(req, 'position', 'Updated position'));
    invalidatePositions();
    return res.json({ success: true, data: row });
  } catch (error) { next(error); }
});

router.post('/positions/bulk-delete', validateBody(bulkDeletePositionsSchema), async (req, res, next) => {
  try {
    await requireCompanyOrganizationAccess(req);
    const ids = [...new Set<string>(req.body.ids)];
    const rows = await organizationDataService.softDeletePositions(ids, req.user?.email || req.user!.id, req.user?.role || 'Staff');
    invalidatePositions();
    return res.json({ success: true, data: { ids: rows } });
  } catch (error) { next(error); }
});

router.delete('/positions/:id', async (req, res, next) => {
  try {
    const id = validId((req.params.id as string));
    await requireCompanyOrganizationAccess(req);
    await organizationDataService.softDeleteWithAudit('positions', id, 'Position not found', organizationAudit(req, 'position', 'Deleted position'));
    invalidatePositions();
    return res.json({ success: true, data: { id } });
  } catch (error) { next(error); }
});

export const organizationPositionController = router;