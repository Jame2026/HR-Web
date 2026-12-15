import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { requireRoles } from '../../../../middleware/guards/rbac.middleware.js';
import { businessDataExportLimiter } from '../../../../middleware/rate-limit.middleware.js';
import { businessDataExportController } from '../controllers/business-data-export.controller.js';

const router = Router();
router.use(authenticate);
router.get(
  '/exports/business-data',
  requireRoles('SUPER_ADMIN', 'SUPER ADMIN'),
  businessDataExportLimiter,
  businessDataExportController.download,
);

export const businessDataExportRoutes = router;
