import { Router } from 'express';
import { authenticate } from '../../../shared/middleware/auth.middleware.js';
import { timeRequestLimiter } from '../middleware/time-request-rate-limit.middleware.js';
import { registerTimeRequestReadRoutes } from '../controllers/time-request-read.controller.js';
import { registerHrReviewerRoutes } from '../controllers/time-request-hr-reviewers.controller.js';
import { registerTimeRequestWriteRoutes } from '../controllers/time-request-write.controller.js';
import { registerTimeRequestDecisionRoutes } from '../controllers/time-request-decision.controller.js';

const router = Router();
router.use(authenticate);
router.use(timeRequestLimiter);
registerTimeRequestReadRoutes(router);
registerHrReviewerRoutes(router);
registerTimeRequestWriteRoutes(router);
registerTimeRequestDecisionRoutes(router);

export const timeRequestRoutes = router;
