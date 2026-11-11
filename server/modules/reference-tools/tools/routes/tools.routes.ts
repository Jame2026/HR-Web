import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { toolsController } from '../controllers/tools.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', toolsController.list);
router.post('/:toolId/assignments', toolsController.grant);
router.patch('/assignments/:assignmentId/revoke', toolsController.revoke);
router.patch('/:toolId/status', toolsController.setStatus);

export const toolsRoutes = router;
