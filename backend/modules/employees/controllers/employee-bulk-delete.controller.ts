import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { employeeBulkDeleteService } from '../services/employee-bulk-delete.service.js';
import { ValidationError } from '../../../utils/http-error.js';
import { assertCanEditEmployeeRecords } from '../policies/employee-manage-access.js';

export const employeeBulkDeleteController = {
  delete: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ ids: z.array(z.uuid()).min(1).max(500) }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('Provide between 1 and 500 valid employee IDs');
      const ids = [...new Set(body.data.ids)];
      await assertCanEditEmployeeRecords(req);
      const [access, targets] = await Promise.all([
        getModuleAccess(req, 'employees'),
        employeeBulkDeleteService.findTargets(ids),
      ]);
      for (const target of targets) {
        assertRecordAccess(access, { employeeId: target.id, branchId: target.branch_id }, { allowOwn: false });
      }
      const result = await employeeBulkDeleteService.delete(ids, req.user?.email || req.user!.id, req.user?.role || 'Staff');
      return res.json({ success: true, data: result });
    } catch (error) { return next(error); }
  },
};
