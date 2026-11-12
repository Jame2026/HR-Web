import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { terminalController } from '../controllers/terminal.controller.js';

const router = Router();
const uuid = z.string().uuid();
const locationInput = z.object({
  name: z.string().trim().min(1).max(160), branch_id: uuid,
  address: z.string().trim().max(500).nullable().optional(), city: z.string().trim().max(120).nullable().optional(),
  site_type: z.string().trim().max(80).optional(), status: z.string().trim().max(40).optional(),
  latitude: z.number().finite().nullable().optional(), longitude: z.number().finite().nullable().optional(), geofence_radius_m: z.number().int().min(1).max(100000).optional(),
}).strict();
const deviceInput = z.object({
  branch_id: uuid.nullable(), work_location_id: uuid.nullable(), device_name: z.string().trim().min(1).max(160),
  device_serial: z.string().trim().min(1).max(160), device_ip: z.string().trim().max(255).nullable(),
  device_port: z.number().int().min(1).max(65535), device_model: z.string().trim().max(160).nullable(),
  status: z.string().trim().max(40).optional(), user_count: z.number().int().min(0).optional(),
}).strict();
const commandInput = z.object({ device_serial: z.string().trim().min(1).max(160), command: z.string().trim().min(1).max(2000) }).strict();
const deviceIdentificationInput = z.object({
  employee_id: uuid,
  device_uuid: uuid,
  device_label: z.string().trim().min(1).max(160),
  manufacturer: z.string().trim().min(1).max(80),
  os: z.enum(['iOS', 'Android']),
  model_info: z.string().trim().max(160).nullable().optional(),
}).strict();

router.use(authenticate);
router.use(async (req, _res, next) => {
  try { await requireModuleAccess(req, 'terminal'); next(); } catch (error) { next(error); }
});

router.get('/dashboard', terminalController.dashboard);
router.post('/locations', validateBody(locationInput), terminalController.createLocation);
router.patch('/locations/:id', validateBody(locationInput.partial()), terminalController.updateLocation);
router.delete('/locations/:id', terminalController.deleteLocation);
router.post('/devices', validateBody(deviceInput), terminalController.createDevice);
router.patch('/devices/:id', validateBody(deviceInput.partial()), terminalController.updateDevice);
router.delete('/devices/:id', terminalController.deleteDevice);
router.post('/devices/:id/ping', terminalController.pingDevice);
router.post('/devices/:id/sync-employees', validateBody(z.object({ employeeIds: z.array(uuid).max(500).optional() }).strict()), terminalController.syncEmployees);
router.post('/commands', validateBody(z.object({ commands: z.array(commandInput).min(1).max(1000) }).strict()), terminalController.queueCommands);
router.get('/device-identifications', terminalController.deviceIdentifications);
router.post('/device-identifications', validateBody(deviceIdentificationInput), terminalController.createDeviceIdentification);
router.patch('/device-identifications/:id/status', validateBody(z.object({ status: z.enum(['approved', 'rejected']) }).strict()), terminalController.updateDeviceIdentificationStatus);
router.patch('/employees/:id/biometric-pin', validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), terminalController.updateEmployeePin);
router.patch('/employees/:id/device-user-id', validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), terminalController.updateEmployeePin);

export const terminalRoutes = router;
