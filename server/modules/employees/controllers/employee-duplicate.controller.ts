import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { employeeDuplicateService } from '../services/employee-duplicate.service.js';
import { ValidationError } from '../../../utils/http-error.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';

const schema = z.object({
  excludeId: z.string().uuid().nullable().optional(),
  email: z.string().trim().max(320).nullable().optional(),
  phone: z.string().trim().max(64).nullable().optional(),
  employeeCode: z.string().trim().max(64).nullable().optional(),
}).strict();

export class EmployeeDuplicateController extends BaseController {
  check = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = schema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid employee duplicate check', input.error.flatten());
      const access = await getModuleAccess(req, 'employees');
      return this.ok(res, await employeeDuplicateService.check(input.data, access));
    } catch (error) { next(error); }
  };
}

export const employeeDuplicateController = new EmployeeDuplicateController();
