import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { notificationController } from '../controllers/notification.controller.js';

const router = Router();
router.use(authenticate);
router.post('/', notificationController.create);
router.put('/fcm-token', notificationController.registerFcmToken);
router.get('/', notificationController.list);
router.patch('/:id/read', notificationController.markOneRead);
router.post('/read', notificationController.markRead);
router.post('/delete', notificationController.removeMany);

export const notificationsRoutes = router;
