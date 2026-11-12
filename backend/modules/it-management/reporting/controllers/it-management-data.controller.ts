import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../../controllers/base.controller.js';
import { getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { itManagementDataService } from '../services/it-management-data.service.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

export class ItManagementDataController extends BaseController {
  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z.object({ branchId: z.string().uuid().optional() }).strict().safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid IT management data query');
      const access = await getModuleAccess(req, 'it-management');
      if (!access.global && !access.hasModule) throw new ForbiddenError('IT management access required');
      const branchId = query.data.branchId ?? null;
      if (query.data.branchId && !canAccessRecord(access, { branchId: query.data.branchId }, { allowOwn: false })) {
        throw new ForbiddenError('You cannot access IT data for this branch');
      }
      if (branchId && !canAccessRecord(access, { branchId }, { allowOwn: false })) {
        throw new ForbiddenError('You cannot access IT data for this branch');
      }
      return this.ok(res, await itManagementDataService.getData(branchId, access.branchId, access.global));
    } catch (error) { next(error); }
  };
}

export const itManagementDataController = new ItManagementDataController();
