import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { requireModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { employeeSettingsService } from '../services/employee-settings.service.js';
import type { EmployeeFieldInfoUpdate, EmployeeSettingsInput } from '../validators/employee-settings.validator.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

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
  getFieldSettings: async (req: Request, res: Response, next: NextFunction) => {
    try {
      await requireModuleAccess(req, 'employees');
      return res.json({ success: true, data: await employeeSettingsService.getFieldSettings() });
    } catch (error) { return next(error); }
  },
  updateFieldSetting: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.id);
      const input = z.object({ is_required: z.boolean().optional(), is_enabled: z.boolean().optional() }).strict()
        .refine((value) => Object.keys(value).length > 0, 'Provide a field setting to update').safeParse(req.body);
      if (!id.success || !input.success) throw new ValidationError('Invalid employee field setting');
      await ensureCompanySettingsAccess(req);
      const row = await employeeSettingsService.updateFieldSetting(id.data, input.data, req.user?.email || req.user!.id, req.user?.role || 'Staff');
      return res.json({ success: true, data: row });
    } catch (error) { return next(error); }
  },
};
