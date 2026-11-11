import { Router, type NextFunction, type Request, type Response } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError } from '../../../../utils/http-error.js';
import { systemSettingsController } from '../controllers/system-settings.controller.js';

/**
 * system_settings key/value store, mounted at /settings/system.
 * - Secrets (passwords, tokens, keys) are write-only: reads return value "" with is_set.
 * - Writing needs a company-wide 'settings' role or a global admin (settings are company-wide).
 */
const router = Router();
router.use(authenticate);

/** Company-wide 'settings' role or a global admin; settings and infrastructure config are company-wide. */
export async function requireCompanySettings(req: Request, _res: Response, next: NextFunction) {
  try {
    const access = await getModuleAccess(req, 'settings');
    if (!access.global && !(access.hasModule && !access.branchId)) throw new ForbiddenError('Company-wide settings access is required');
    next();
  } catch (error) { next(error); }
}

router.get('/', systemSettingsController.list);

router.put('/', requireCompanySettings, systemSettingsController.update);

export const systemSettingsRoutes = router;
