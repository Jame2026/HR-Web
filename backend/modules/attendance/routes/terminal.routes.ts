import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { getModuleAccess, requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError } from '../../../utils/http-error.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { terminalController } from '../controllers/terminal.controller.js';

const router = Router();
const uuid = z.uuid();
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

/** Seeing the terminal pages is not enough to change them: each action needs its own terminal module. */
const allow = (...modules: string[]): RequestHandler => async (req, _res, next) => {
  try {
    const access = await Promise.all(modules.map((module) => getModuleAccess(req, module)));
    if (!access.some((entry) => entry.hasModule)) throw new ForbiddenError('This terminal action is not permitted');
    next();
  } catch (error) { next(error); }
};
const devices = allow('terminal-devices');
const enrollments = allow('terminal-employee-on-devices');
const identifications = allow('terminal-device-identifications');

const migrations = allow('terminal-device-migration');

router.use(authenticate);
router.use(async (req, _res, next) => {
  try { await requireModuleAccess(req, 'terminal'); next(); } catch (error) { next(error); }
});

router.get('/dashboard', terminalController.dashboard);
router.get('/form-options', devices, terminalController.formOptions);
// Locations are written through /organization/work-sites, which validates and audits them.
router.get('/clock-locations', terminalController.clockLocations);
router.post('/devices', devices, validateBody(deviceInput), terminalController.createDevice);
router.put('/devices/:id', devices, validateBody(deviceInput.partial()), terminalController.updateDevice);
router.delete('/devices/:id', devices, terminalController.deleteDevice);
router.post('/devices/:id/ping', devices, terminalController.pingDevice);
router.post('/devices/:id/turn-off', devices, terminalController.turnOffDevice);
router.post('/devices/:id/turn-on', devices, terminalController.turnOnDevice);
router.post('/devices/:id/enroll-fingerprint', enrollments, validateBody(z.object({ employeeId: uuid, fingerId: z.number().int().min(0).max(9) }).strict()), terminalController.enrollFingerprint);
const employeeList = z.object({ employeeIds: z.array(uuid).min(1).max(500) }).strict();
router.get('/enrollments', enrollments, terminalController.enrollments);
router.post('/devices/:id/employees/add', enrollments, validateBody(employeeList), terminalController.addToDevice);
router.post('/devices/:id/employees/remove', enrollments, validateBody(employeeList), terminalController.removeFromDevice);
router.post('/devices/:id/employees/cancel', enrollments, validateBody(z.object({ employeeId: uuid }).strict()), terminalController.cancelAdd);
router.post('/devices/:id/employees/export-log', enrollments, validateBody(z.object({ count: z.number().int().min(0) }).strict()), terminalController.recordExport);
router.post('/employees/:id/assign-pin', enrollments, terminalController.assignPin);
router.post('/auto-assign-pins', enrollments, terminalController.autoAssignPins);
router.post('/devices/:id/sync-employees', allow('terminal-devices', 'terminal-employee-on-devices'), validateBody(z.object({ employeeIds: z.array(uuid).max(500).optional() }).strict()), terminalController.syncEmployees);
router.post('/commands', devices, validateBody(z.object({ commands: z.array(commandInput).min(1).max(1000) }).strict()), terminalController.queueCommands);
router.post('/migrate', migrations, validateBody(z.object({ sourceDeviceId: uuid, targetDeviceId: uuid }).strict()), terminalController.startMigration);
router.get('/migrations', migrations, terminalController.listMigrations);
router.get('/migrations/:id', migrations, terminalController.getMigration);
router.post('/migrations/:id/cancel', migrations, terminalController.cancelMigration);
router.get('/device-identifications', terminalController.deviceIdentifications);
router.post('/device-identifications', identifications, validateBody(deviceIdentificationInput), terminalController.createDeviceIdentification);
router.post('/device-identifications/:id/status', identifications, validateBody(z.object({ status: z.enum(['approved', 'rejected']) }).strict()), terminalController.updateDeviceIdentificationStatus);
router.put('/employees/:id/biometric-pin', enrollments, validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), terminalController.updateEmployeePin);
router.put('/employees/:id/device-user-id', enrollments, validateBody(z.object({ biometric_user_id: z.string().trim().regex(/^\d{1,14}$/).nullable() }).strict()), terminalController.updateEmployeePin);

export const terminalRoutes = router;
