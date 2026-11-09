import type { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../../controllers/base.controller.js';
import { dashboardService, DashboardService } from '../services/dashboard.service.js';

export class DashboardController extends BaseController {
  constructor(private service: DashboardService = dashboardService) { super(); }

  selfService = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const employeeId = req.user?.employeeId;
      if (!employeeId) return this.ok(res, { employee: null, leaveRequests: [], attendance: null, announcements: [] });
      return this.ok(res, await this.service.getSelfService(employeeId));
    } catch (error) { next(error); }
  };

  company = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branchId = String(req.query.branchId || '');
      const from = new Date(String(req.query.from || new Date().toISOString().slice(0, 10)));
      const to = new Date(String(req.query.to || new Date().toISOString().slice(0, 10)));
      if (!branchId) return res.status(400).json({ error: { code: 'BRANCH_REQUIRED', message: 'branchId is required' } });
      return this.ok(res, await this.service.getCompany(branchId, from, to, req.user?.id));
    } catch (error) { next(error); }
  };
}

export const dashboardController = new DashboardController();
