import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { ForbiddenError, NotFoundError, ValidationError } from '../utils/http-error.js';
import { employeeSettingsController } from '../controllers/employee-settings.controller.js';
import { employeeFieldInfoUpdateSchema, employeeSettingsSchema } from '../validators/employee-settings.validator.js';

const router = Router();
const updateSchema = z.object({
  is_required: z.boolean().optional(),
  is_enabled: z.boolean().optional(),
}).strict().refine((value) => Object.keys(value).length > 0, 'Provide a field setting to update');

router.get('/field-settings', async (req, res, next) => {
  try {
    await requireModuleAccess(req, 'employees');
    const rows = await prisma.employee_field_settings.findMany({ orderBy: [{ display_order: 'asc' }, { field_key: 'asc' }] });
    return res.json({ success: true, data: rows });
  } catch (error) { next(error); }
});

router.get('/settings', employeeSettingsController.get);
router.put('/settings', validateBody(employeeSettingsSchema), employeeSettingsController.update);
router.patch('/settings/field-info', validateBody(employeeFieldInfoUpdateSchema), employeeSettingsController.updateFieldInfo);

router.patch('/field-settings/:id', validateBody(updateSchema), async (req, res, next) => {
  try {
    if (!z.string().uuid().safeParse(req.params.id).success) throw new ValidationError('Invalid field setting ID');
    const access = await requireModuleAccess(req, 'employees');
    if (!access.global && access.branchId) throw new ForbiddenError('Company-wide employee access is required');
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.employee_field_settings.findUnique({ where: { id: req.params.id }, select: { id: true, field_key: true } });
      if (!existing) throw new NotFoundError('Employee field setting not found');
      const row = await tx.employee_field_settings.update({ where: { id: existing.id }, data: {
        is_required: req.body.is_required, is_enabled: req.body.is_enabled, updated_at: new Date(),
      } });
      await tx.audit_logs.create({ data: {
        module: 'employees', action: 'updated', entity_type: 'employee_field_setting', entity_id: existing.id,
        actor_name: req.user?.email || req.user!.id, actor_role: req.user?.role || 'Staff',
        description: `Updated employee field setting ${existing.field_key}`,
      } });
      return row;
    });
    return res.json({ success: true, data: result });
  } catch (error) { next(error); }
});

export const employeeFieldRoutes = router;
