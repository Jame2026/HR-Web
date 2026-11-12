import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { announcementController } from '../controllers/announcement.controller.js';

const router = Router();
router.use(authenticate);

router.get('/', announcementController.list);
router.get('/acknowledgements', announcementController.acknowledgements);
router.get('/urgent', announcementController.getUrgent);
router.post('/:id/view', announcementController.incrementView);
router.patch('/:id/pin', announcementController.setPinned);
router.post('/', announcementController.save);
router.patch('/:id', announcementController.save);
router.delete('/:id', announcementController.remove);
router.post('/:id/acknowledge', announcementController.acknowledge);

export const announcementsRoutes = router;
