import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { employeeDuplicateService } from '../services/employee-duplicate.service.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';

const schema = z.object({
  excludeId: z.uuid().nullable().optional(),
  email: z.string().trim().max(320).nullable().optional(),
  phone: z.string().trim().max(64).nullable().optional(),
  employeeCode: z.string().trim().max(64).nullable().optional(),
}).strict();

export class EmployeeDuplicateController extends BaseController {
  check = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = schema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid employee duplicate check', z.flattenError(input.error));
      const access = await getModuleAccess(req, 'employees');
      if (!access.global && !access.hasModule) {
        const ownEmail = !input.data.email || input.data.email.toLowerCase() === req.user?.email?.toLowerCase();
        const ownCheck = Boolean(access.employeeId) && input.data.excludeId === access.employeeId && ownEmail && !input.data.employeeCode;
        if (!ownCheck) throw new ForbiddenError('You can only check your own contact details');
      }
      return this.ok(res, await employeeDuplicateService.check(input.data, access));
    } catch (error) { next(error); }
  };
}

export const employeeDuplicateController = new EmployeeDuplicateController();
