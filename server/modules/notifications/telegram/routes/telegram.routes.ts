import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { telegramController } from '../controllers/telegram.controller.js';

const router = Router();
// Telegram's webhook is public; authenticate it with Telegram's secret-token header.
router.post('/webhook', telegramController.webhook);
router.use(authenticate);
router.get('/enabled', telegramController.enabled);
router.post('/send', telegramController.send);

export const telegramRoutes = router;
