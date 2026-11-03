import type { Request, Response, NextFunction } from 'express';
import { requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { employeeSettingsService } from '../services/employee-settings.service.js';
import type { EmployeeFieldInfoUpdate, EmployeeSettingsInput } from '../validators/employee-settings.validator.js';
import { ForbiddenError } from '../utils/http-error.js';

async function ensureCompanySettingsAccess(req: Request) {
  const access = await requireModuleAccess(req, 'employees');
  if (!access.global) throw new ForbiddenError('Company-wide employee access is required');
}

export const employeeSettingsController = {
  get: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await requireModuleAccess(req, 'employees');
      return res.json({ success: true, data: await employeeSettingsService.get() });
    } catch (error) { return next(error); }
  },
  update: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await ensureCompanySettingsAccess(req);
      const result = await employeeSettingsService.update(
        req.body as EmployeeSettingsInput,
        req.user?.email || req.user!.id,
        req.user?.role || 'Staff',
      );
      return res.json({ success: true, data: result });
    } catch (error) { return next(error); }
  },
  updateFieldInfo: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await ensureCompanySettingsAccess(req);
      const result = await employeeSettingsService.updateFieldInfo(
        req.body as EmployeeFieldInfoUpdate,
        req.user?.email || req.user!.id,
        req.user?.role || 'Staff',
      );
      return res.json({ success: true, data: result });
    } catch (error) { return next(error); }
  },
};
