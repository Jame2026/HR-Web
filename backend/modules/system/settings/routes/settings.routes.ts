import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { infrastructureSettingsController } from '../controllers/infrastructure-settings.controller.js';
import { telegramBotController } from '../../../notifications/telegram/controllers/telegram-bot.controller.js';
import { requireCompanySettings } from './system-settings.routes.js';
import { createRateLimiter } from '../../../../middleware/security/rate-limit.middleware.js';

const smtpTestLimiter = createRateLimiter({ windowMs: 10 * 60 * 1000, max: 5, keyGenerator: (req) => `smtp-test:${req.user?.id || req.ip || 'unknown'}` });

const settingsRouter = Router();
settingsRouter.use(authenticate, requireCompanySettings);

settingsRouter.post('/smtp/test', smtpTestLimiter, infrastructureSettingsController.testSmtp);
settingsRouter.get('/telegram/bot', telegramBotController.status);
settingsRouter.put('/telegram/bot', telegramBotController.exchange);

export const settingsRoutes = settingsRouter;
