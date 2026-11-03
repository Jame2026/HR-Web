import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { announcementController } from '../controllers/announcement.controller.js';

const router = Router();
router.use(authenticate);

router.get('/urgent', announcementController.getUrgent);
router.post('/:id/acknowledge', announcementController.acknowledge);

export const announcementsRoutes = router;
