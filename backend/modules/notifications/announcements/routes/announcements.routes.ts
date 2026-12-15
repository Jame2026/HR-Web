import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { announcementController } from '../controllers/announcement.controller.js';
import { createRateLimiter } from '../../../../middleware/security/rate-limit.middleware.js';

const viewLimiter = createRateLimiter({ windowMs: 60_000, max: 30, keyGenerator: (req) => `announcement-view:${req.user?.id ?? req.ip}` });

const router = Router();
router.use(authenticate);

router.get('/', announcementController.list);
router.get('/acknowledgements', announcementController.acknowledgements);
router.get('/urgent', announcementController.getUrgent);
router.post('/:id/view', viewLimiter, announcementController.incrementView);
router.post('/:id/pin', announcementController.setPinned);
router.post('/', announcementController.save);
router.put('/:id', announcementController.save);
router.delete('/:id', announcementController.remove);
router.post('/:id/acknowledge', announcementController.acknowledge);

export const announcementsRoutes = router;
