import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { dashboardController } from '../controllers/dashboard.controller.js';

const router = Router();
router.use(authenticate);

// Self-service home data is loaded through the API; identity comes from the authenticated token.
router.get('/me', dashboardController.selfService);
router.get('/company', dashboardController.company);
router.get('/core-hr', dashboardController.coreHr);

export const dashboardRoutes = router;
