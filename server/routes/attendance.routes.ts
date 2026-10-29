import { Router } from 'express';
import { attendanceController } from '../controllers/attendance.controller.js';
import { validateBody } from '../middleware/validation.middleware.js';
import { CheckInSchema } from '../validators/attendance.validator.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { requireRoles } from '../middleware/guards/rbac.middleware.js';

const router = Router();

router.use(authenticate);

router.post('/check-in', validateBody(CheckInSchema), attendanceController.checkIn);
router.post('/check-out', validateBody(CheckInSchema), attendanceController.checkOut);
// Restricted because this deliberately replaces the selected employee's
// machine-derived punches for the chosen month.
router.post('/rebuild-biometric', requireRoles('SUPER_ADMIN', 'ADMIN', 'HR ADMIN'), attendanceController.rebuildFromBiometricLogs);

export const attendanceRoutes = router;
