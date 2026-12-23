import { Router } from 'express';
import { leaveController } from '../controllers/leave.controller.js';
import { validateBody } from '../../../middleware/validation.middleware.js';
import { CreateLeaveSchema } from '../validators/leave.validator.js';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { leaveDecisionLimiter, leaveWriteLimiter } from '../middleware/leave-rate-limit.middleware.js';
import { z } from 'zod';
import { leaveRequestRoutes } from './leave-request.routes.js';

const router = Router();

router.use(authenticate);
router.use(leaveRequestRoutes);

router.post('/apply', leaveWriteLimiter, validateBody(CreateLeaveSchema), leaveController.apply);
router.get('/', leaveController.list);
router.get('/team', leaveController.team);
router.post('/export-trails', leaveController.exportTrails);
router.post('/:id/decision', leaveDecisionLimiter, validateBody(z.object({
  action: z.enum(['approve', 'reject']),
  stepId: z.string().trim().min(1).max(256),
  note: z.string().max(2000).optional(),
}).strict()), leaveController.decision);
router.get('/:id/decision-state', leaveController.decisionState);
router.get('/:id/decision-trail', leaveController.decisionTrail);
router.post('/:id/approve', leaveController.approve);

export const leaveRoutes = router;
