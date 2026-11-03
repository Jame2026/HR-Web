import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { requireModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../services/module-access-policy.js';
import { analyticsService } from '../services/analytics.service.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';

export class AnalyticsController {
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
