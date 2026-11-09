import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { hireDataService } from '../services/hire-data.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';

export const hireDataController = {
  get: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.string().uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid hiring data scope');
      const access = await getModuleAccess(req, 'hire');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Hiring access is required');
      if (query.data.branchId) assertRecordAccess(access, { branchId: query.data.branchId }, { allowOwn: false });
      const branchId = access.global ? query.data.branchId : access.branchId;
      res.json({ success: true, data: await hireDataService.getHireData(branchId) });
    } catch (error) { next(error); }
  },
};
