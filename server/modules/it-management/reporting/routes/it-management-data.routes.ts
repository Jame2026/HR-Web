import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { itManagementDataController } from '../controllers/it-management-data.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', itManagementDataController.list);

export const itManagementDataRoutes = router;
