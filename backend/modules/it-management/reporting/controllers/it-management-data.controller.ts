import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../../controllers/base.controller.js';
import { requireAssetRead } from '../../assets/services/it-asset-access.js';
import { canAccessRecord } from '../../../../services/module-access-policy.js';
import { itManagementDataService } from '../services/it-management-data.service.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';

export class ItManagementDataController extends BaseController {
  /**
   * Validates overview filters and business-unit access before returning management data.
   */
  list = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const query = z
        .object({ branchId: z.string().uuid().optional(), all: z.enum(['true']).optional() })
        .strict()
        .safeParse(req.query);
      if (!query.success) throw new ValidationError('Invalid IT management data query');
      const access = await requireAssetRead(req);
      if (!access.global && !access.hasModule) throw new ForbiddenError('IT management access required');
      /**
       * All business units at once: super admins only (e.g. Asset Movement → All Business Units).
       */
      const allBranches = query.data.all === 'true';
      if (allBranches && !access.isSuperAdmin)
        throw new ForbiddenError('Only super admins can view all business units');
      const branchId = allBranches ? null : query.data.branchId ?? null;
      if (
        query.data.branchId &&
        !canAccessRecord(access, { branchId: query.data.branchId }, { allowOwn: false })
      ) {
        throw new ForbiddenError('You cannot access IT data for this branch');
      }
      if (branchId && !canAccessRecord(access, { branchId }, { allowOwn: false })) {
        throw new ForbiddenError('You cannot access IT data for this branch');
      }
      return this.ok(res, await itManagementDataService.getData(branchId, access, false, allBranches));
    } catch (error) {
      next(error);
    }
  };
}

export const itManagementDataController = new ItManagementDataController();
