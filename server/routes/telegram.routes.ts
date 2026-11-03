import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware.js';
import { telegramController } from '../controllers/telegram.controller.js';

const router = Router();
router.use(authenticate);
router.get('/enabled', telegramController.enabled);
router.post('/send', telegramController.send);

export const telegramRoutes = router;
