import { Router, type NextFunction, type Request, type Response } from 'express';
import { authenticate } from '../../../../shared/middleware/auth.middleware.js';
import { prisma } from '../../../../config/database.js';
import { getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError } from '../../../../utils/http-error.js';
import { systemSettingsController } from '../controllers/system-settings.controller.js';

const router = Router();
router.use(authenticate);

export async function hasCompanySettings(req: Request) {
  const access = await getModuleAccess(req, 'settings');
  if (access.global) return true;
  if (!access.hasModule) return false;
  const assignment = await prisma.user_role_assignments.findFirst({
    where: { deleted_at: null, OR: [{ user_id: req.user!.id }, ...(req.user?.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : [])] },
    select: { app_roles: { select: { branch_id: true } } },
    orderBy: { updated_at: 'desc' },
  });
  return Boolean(assignment?.app_roles && !assignment.app_roles.branch_id);
}

export async function requireCompanySettings(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!await hasCompanySettings(req)) throw new ForbiddenError('Company-wide settings access is required');
    next();
  } catch (error) { next(error); }
}

router.get('/', systemSettingsController.list);

router.put('/', requireCompanySettings, systemSettingsController.update);

export const systemSettingsRoutes = router;
