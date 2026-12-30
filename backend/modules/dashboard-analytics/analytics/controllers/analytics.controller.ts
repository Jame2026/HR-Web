import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { assertRecordAccess, getModuleAccess, requireModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { analyticsService } from '../services/analytics.service.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

export class AnalyticsController {
  /** `requiredModule` matches `requires` in the frontend's reportCatalog.ts. */
  private async reportRowFilters(req: Request, requiredModule?: 'payroll' | 'finance' | 'hire') {
    if (requiredModule) await requireModuleAccess(req, requiredModule);
    const query = z.object({
      branchId: z.uuid().optional(), dateFrom: z.iso.date().optional(), dateTo: z.iso.date().optional(),
      recordStatus: z.enum(['all', 'active', 'deleted']).default('all'),
    }).strict().refine((value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo, {
      message: 'dateFrom must not be after dateTo', path: ['dateFrom'],
    }).safeParse(req.query);
    if (!query.success) throw new ValidationError('Invalid report filters', z.flattenError(query.error));
    const reportAccess = await getModuleAccess(req, 'reports');
    const analyticsAccess = await getModuleAccess(req, 'analytics');
    const access = reportAccess.global || reportAccess.hasModule ? reportAccess : analyticsAccess;
    if (!access.global && !access.hasModule) throw new ForbiddenError('Reports access is required');
    if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
    return { ...query.data, branchId: access.global ? query.data.branchId : access.branchId };
  }

  async getReportFilters(req: Request, res: Response, next: NextFunction) {
    try {
      const query = z.object({ branchId: z.uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid report filters', z.flattenError(query.error));
      const reportAccess = await getModuleAccess(req, 'reports');
      const analyticsAccess = await getModuleAccess(req, 'analytics');
      const access = reportAccess.global || reportAccess.hasModule ? reportAccess : analyticsAccess;
      if (!access.global && !access.hasModule) throw new ForbiddenError('Reports access is required');
      if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
      const branchId = access.global ? query.data.branchId : access.branchId;
      return res.json({ success: true, data: await analyticsService.getReportFilters(branchId) });
    } catch (error) { next(error); }
  }

  async getAttendanceReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const query = z.object({
        branchId: z.uuid().optional(),
        dateFrom: z.iso.date().optional(),
        dateTo: z.iso.date().optional(),
        recordStatus: z.enum(['all', 'active', 'deleted']).default('all'),
      }).strict().refine((value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo, {
        message: 'dateFrom must not be after dateTo', path: ['dateFrom'],
      }).safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid attendance report filters', z.flattenError(query.error));
      const reportAccess = await getModuleAccess(req, 'reports');
      const analyticsAccess = await getModuleAccess(req, 'analytics');
      const access = reportAccess.global || reportAccess.hasModule ? reportAccess : analyticsAccess;
      if (!access.global && !access.hasModule) throw new ForbiddenError('Reports access is required');
      if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
      const branchId = access.global ? query.data.branchId : access.branchId;
      const records = await analyticsService.getAttendanceReportRows({ ...query.data, branchId });
      return res.json({ success: true, data: records });
    } catch (error) { next(error); }
  }

  async getExpenseReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = await this.reportRowFilters(req, 'finance');
      return res.json({ success: true, data: await analyticsService.getExpenseReportRows(filters) });
    } catch (error) { next(error); }
  }

  async getCandidateReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = await this.reportRowFilters(req, 'hire');
      return res.json({ success: true, data: await analyticsService.getCandidateReportRows(filters) });
    } catch (error) { next(error); }
  }

  async getLeaveReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = await this.reportRowFilters(req);
      return res.json({ success: true, data: await analyticsService.getLeaveReportRows(filters) });
    } catch (error) { next(error); }
  }

  async getPayrollReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = await this.reportRowFilters(req, 'payroll');
      return res.json({ success: true, data: await analyticsService.getPayrollReportRows(filters) });
    } catch (error) { next(error); }
  }

  async getHeadcountReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = await this.reportRowFilters(req);
      return res.json({ success: true, data: await analyticsService.getHeadcountReportRows(filters) });
    } catch (error) { next(error); }
  }

  async getOnboardingReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = await this.reportRowFilters(req);
      return res.json({ success: true, data: await analyticsService.getOnboardingReportRows(filters) });
    } catch (error) { next(error); }
  }

  async getOnboardingTaskReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = await this.reportRowFilters(req);
      return res.json({ success: true, data: await analyticsService.getOnboardingTaskReportRows(filters) });
    } catch (error) { next(error); }
  }

  async getWorkLogReportRows(req: Request, res: Response, next: NextFunction) {
    try {
      const filters = await this.reportRowFilters(req);
      return res.json({ success: true, data: await analyticsService.getWorkLogReportRows(filters) });
    } catch (error) { next(error); }
  }

  async getBranchAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = z.uuid().safeParse(req.query.branchId);
      if (!branchId.success) throw new ValidationError('A valid branchId query parameter is required');
      const access = await requireModuleAccess(req, 'analytics');
      if (!canAccessRecord(access, { branchId: branchId.data }, { allowOwn: false })) throw new ForbiddenError();
      const result = await analyticsService.getBranchAnalytics(branchId.data);
      return res.json({ success: true, data: result });
    } catch (error) { next(error); }
  }
}

export const analyticsController = new AnalyticsController();
