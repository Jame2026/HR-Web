import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { toolsController } from '../controllers/tools.controller.js';

const router = Router();
router.use(authenticate);
router.get('/', toolsController.list);
router.post('/:toolId/assignments', toolsController.grant);
router.post('/assignments/:assignmentId/revoke', toolsController.revoke);
router.post('/:toolId/status', toolsController.setStatus);

export const toolsRoutes = router;
