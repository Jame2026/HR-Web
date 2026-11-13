import { Router } from 'express';
import { recruitmentJobController } from '../controllers/recruitment-job.controller.js';

// Mounted inside the authenticated recruitment router.
const router = Router();
router.get('/jobs', recruitmentJobController.list);
router.post('/jobs', recruitmentJobController.create);
router.put('/jobs/:id', recruitmentJobController.update);
router.post('/jobs/:id/status', recruitmentJobController.setStatus);
router.delete('/jobs/:id', recruitmentJobController.remove);

export const recruitmentJobRoutes = router;
