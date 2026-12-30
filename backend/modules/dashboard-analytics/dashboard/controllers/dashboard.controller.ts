import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { getCambodiaDateStr } from '../../../../utils/time.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { coreHrSummary } from '../services/core-hr-summary.service.js';
import { BaseController } from '../../../../controllers/base.controller.js';
import { assertRecordAccess, requireModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { dashboardService, DashboardService } from '../services/dashboard.service.js';

export class DashboardController extends BaseController {
  constructor(private readonly service: DashboardService = dashboardService) { super(); }

  selfService = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = req.user?.employeeId;
      if (!employeeId) return this.ok(res, { employee: null, leaveRequests: [], attendance: null, announcements: [] });
      return this.ok(res, await this.service.getSelfService(employeeId));
    } catch (error) { next(error); }
  };

  coreHr = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branchId = z.uuid().safeParse(req.query.branchId);
      if (!branchId.success) throw new ValidationError('A valid branchId query parameter is required');
      const access = await requireModuleAccess(req, 'analytics');
      assertRecordAccess(access, { branchId: branchId.data }, { allowOwn: false });
      return this.ok(res, await coreHrSummary(branchId.data, getCambodiaDateStr()));
    } catch (error) { next(error); }
  };

  company = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { branchId, from: fromQuery, to: toQuery } = req.query;
      if (!branchId) return res.status(400).json({ error: { code: 'BRANCH_REQUIRED', message: 'branchId is required' } });
      if (typeof branchId !== 'string' || (fromQuery != null && typeof fromQuery !== 'string') || (toQuery != null && typeof toQuery !== 'string')) {
        return res.status(400).json({ error: { code: 'INVALID_QUERY', message: 'branchId, from and to must be strings' } });
      }
      const access = await requireModuleAccess(req, 'analytics');
      assertRecordAccess(access, { branchId }, { allowOwn: false });
      const today = new Date().toISOString().slice(0, 10);
      const from = new Date(fromQuery || today);
      const to = new Date(toQuery || today);
      return this.ok(res, await this.service.getCompany(branchId, from, to, req.user?.id));
    } catch (error) { next(error); }
  };
}

export const dashboardController = new DashboardController();
