import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { requireRoles } from '../../../../middleware/guards/rbac.middleware.js';
import { businessDataExportController } from '../controllers/business-data-export.controller.js';

const router = Router();
router.use(authenticate);
router.get('/exports/business-data', requireRoles('SUPER_ADMIN', 'SUPER ADMIN'), businessDataExportController.download);

export const businessDataExportRoutes = router;
