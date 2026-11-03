import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from './base.controller.js';
import { employeeDuplicateService } from '../services/employee-duplicate.service.js';
import { ValidationError } from '../utils/http-error.js';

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
      return this.ok(res, await employeeDuplicateService.check(input.data));
    } catch (error) { next(error); }
  };
}

export const employeeDuplicateController = new EmployeeDuplicateController();
