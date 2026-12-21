import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { overtimeLimiter } from '../middleware/overtime-rate-limit.middleware.js';
import { overtimeCreateSchema, overtimeStatusSchema, overtimeVoidSchema } from '../validators/overtime.validator.js';
import * as controller from '../controllers/overtime.controller.js';

const router = Router();
router.use(authenticate);
router.use(overtimeLimiter);

router.get('/overtime', controller.list);
router.post('/overtime', validateBody(overtimeCreateSchema), controller.create);
router.post('/overtime/:id/void', validateBody(overtimeVoidSchema), controller.voidRequest);
router.post('/overtime/:id/status', validateBody(overtimeStatusSchema), controller.updateStatus);
router.delete('/overtime/:id', controller.remove);

export const overtimeRoutes = router;
