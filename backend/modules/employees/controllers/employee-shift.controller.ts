import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { employeeShiftService } from '../services/employee-shift.service.js';
import { ValidationError } from '../../../utils/http-error.js';
import { prisma } from '../../../config/database.js';
import { assertRecordAccess, getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { NotFoundError } from '../../../utils/http-error.js';

export const employeeShiftController = {
  get: async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = z.string().uuid().safeParse(req.params.employeeId);
      if (!id.success) throw new ValidationError('Invalid employee ID');
      const employee = await prisma.employees.findFirst({ where: { id: id.data, deleted_at: null }, select: { id: true, branch_id: true } });
      if (!employee) throw new NotFoundError('Employee not found');
      const access = await getModuleAccess(req, 'employees');
      assertRecordAccess(access, { employeeId: employee.id, branchId: employee.branch_id }, { allowOwn: true });
      res.json({ success: true, data: await employeeShiftService.getLatestAssignment(id.data) });
    } catch (error) { next(error); }
  },
};
