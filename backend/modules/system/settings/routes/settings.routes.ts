import { Router } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { infrastructureSettingsController } from '../controllers/infrastructure-settings.controller.js';
import { requireCompanySettings } from './system-settings.routes.js';

/** SMTP and cache/Redis infrastructure settings. */
const settingsRouter = Router();
settingsRouter.use(authenticate, requireCompanySettings);

settingsRouter.post('/smtp/test', infrastructureSettingsController.testSmtp);
settingsRouter.post('/smtp/send-invite', infrastructureSettingsController.sendInvite);
settingsRouter.get('/cache/status', infrastructureSettingsController.cacheStatus);
settingsRouter.post('/cache/toggle', infrastructureSettingsController.toggleCache);
settingsRouter.post('/cache/clear', infrastructureSettingsController.clearCache);
settingsRouter.post('/cache/benchmark', infrastructureSettingsController.benchmarkCache);
settingsRouter.get('/cache/config', infrastructureSettingsController.getRedisConfig);
settingsRouter.post('/cache/test-connection', infrastructureSettingsController.testRedisConnection);
settingsRouter.post('/cache/update-config', infrastructureSettingsController.updateRedisConfig);

export const settingsRoutes = settingsRouter;
