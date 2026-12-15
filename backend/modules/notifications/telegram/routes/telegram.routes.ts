import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { telegramController } from '../controllers/telegram.controller.js';
import { createRateLimiter } from '../../../../middleware/security/rate-limit.middleware.js';

const sendLimiter = createRateLimiter({ windowMs: 60_000, max: 20, keyGenerator: (req) => `telegram-send:${req.user?.id ?? req.ip}` });

const router = Router();
// Telegram's webhook is public; authenticate it with Telegram's secret-token header.
router.post('/webhook', telegramController.webhook);
router.use(authenticate);
router.get('/enabled', telegramController.enabled);
router.post('/send', sendLimiter, telegramController.send);

export const telegramRoutes = router;
