import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { assertRecordAccess, getModuleAccess, requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { analyticsService } from '../services/analytics.service.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';

export class AnalyticsController {
  async getReportFilters(req: Request, res: Response, next: NextFunction) {
    try {
      const query = z.object({ branchId: z.string().uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid report filters', query.error.flatten());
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
        branchId: z.string().uuid().optional(),
        dateFrom: z.iso.date().optional(),
        dateTo: z.iso.date().optional(),
        recordStatus: z.enum(['all', 'active', 'deleted']).default('all'),
      }).strict().refine((value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo, {
        message: 'dateFrom must not be after dateTo', path: ['dateFrom'],
      }).safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid attendance report filters', query.error.flatten());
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

  async getBranchAnalytics(req: Request, res: Response, next: NextFunction) {
    try {
      const branchId = z.string().uuid().safeParse(req.query.branchId);
      if (!branchId.success) throw new ValidationError('A valid branchId query parameter is required');
      const access = await requireModuleAccess(req, 'analytics');
      if (!canAccessRecord(access, { branchId: branchId.data }, { allowOwn: false })) throw new ForbiddenError();
      const result = await analyticsService.getBranchAnalytics(branchId.data);
      return res.json({ success: true, data: result });
    } catch (error) { next(error); }
  }
}

export const analyticsController = new AnalyticsController();
