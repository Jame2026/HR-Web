import type { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../../controllers/base.controller.js';
import { employeeProfileService } from '../services/employee-profile.service.js';
import { UnauthorizedError } from '../../../utils/http-error.js';

export class EmployeeProfileController extends BaseController {
  get = async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user?.id) throw new UnauthorizedError();
      const data = await employeeProfileService.getProfile({
        userId: req.user.id,
        email: req.user.email,
        employeeId: req.user.employeeId,
      });
      return this.ok(res, data);
    } catch (error) { next(error); }
  };
}

export const employeeProfileController = new EmployeeProfileController();
