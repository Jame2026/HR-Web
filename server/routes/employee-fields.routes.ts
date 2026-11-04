import { routeParam } from '../utils/route-param.js';
import { Router } from 'express';
import { validateBody } from '../middleware/validation.middleware.js';
import { employeeSettingsController } from '../controllers/employee-settings.controller.js';
import { employeeFieldInfoUpdateSchema, employeeSettingsSchema } from '../validators/employee-settings.validator.js';

const router = Router();
router.get('/field-settings', employeeSettingsController.getFieldSettings);

router.get('/settings', employeeSettingsController.get);
router.put('/settings', validateBody(employeeSettingsSchema), employeeSettingsController.update);
router.patch('/settings/field-info', validateBody(employeeFieldInfoUpdateSchema), employeeSettingsController.updateFieldInfo);

<<<<<<< HEAD
router.patch('/field-settings/:id', employeeSettingsController.updateFieldSetting);
=======
router.patch('/field-settings/:id', validateBody(updateSchema), async (req, res, next) => {
  try {
    if (!z.string().uuid().safeParse(routeParam(req.params.id)).success) throw new ValidationError('Invalid field setting ID');
    const access = await requireModuleAccess(req, 'employees');
    if (!access.global && access.branchId) throw new ForbiddenError('Company-wide employee access is required');
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.employee_field_settings.findUnique({ where: { id: routeParam(req.params.id) }, select: { id: true, field_key: true } });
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
>>>>>>> 0ebe9ba8bd442ae2849b3715d3ecaa46171a25c0

export const employeeFieldRoutes = router;
