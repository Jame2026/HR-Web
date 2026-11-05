import { Router } from 'express';
import { validateBody } from '../../middleware/validation.middleware.js';
import { employeeSettingsController } from '../../controllers/employee-settings.controller.js';
import { employeeFieldInfoUpdateSchema, employeeSettingsSchema } from '../../validators/employee-settings.validator.js';

const router = Router();
router.get('/field-settings', employeeSettingsController.getFieldSettings);

router.get('/settings', employeeSettingsController.get);
router.put('/settings', validateBody(employeeSettingsSchema), employeeSettingsController.update);
router.patch('/settings/field-info', validateBody(employeeFieldInfoUpdateSchema), employeeSettingsController.updateFieldInfo);

router.patch('/field-settings/:id', employeeSettingsController.updateFieldSetting);

export const employeeFieldRoutes = router;
