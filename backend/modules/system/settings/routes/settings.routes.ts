import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { infrastructureSettingsController } from '../controllers/infrastructure-settings.controller.js';
import { telegramBotController } from '../../../notifications/telegram/controllers/telegram-bot.controller.js';
import { requireCompanySettings } from './system-settings.routes.js';

/** SMTP and Telegram bot infrastructure settings. */
const settingsRouter = Router();
settingsRouter.use(authenticate, requireCompanySettings);

settingsRouter.post('/smtp/test', infrastructureSettingsController.testSmtp);
settingsRouter.post('/smtp/send-invite', infrastructureSettingsController.sendInvite);
settingsRouter.get('/telegram/bot', telegramBotController.status);
settingsRouter.put('/telegram/bot', telegramBotController.exchange);

export const settingsRoutes = settingsRouter;
