import type { Request, Response, NextFunction } from 'express';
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
