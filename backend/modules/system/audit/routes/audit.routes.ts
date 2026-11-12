import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { auditController } from '../controllers/audit.controller.js';

/** Authenticated audit activity creation and branch-scoped listing. */
const router = Router();
router.use(authenticate);
router.post('/', auditController.create);
router.get('/', auditController.list);

export const auditRoutes = router;
