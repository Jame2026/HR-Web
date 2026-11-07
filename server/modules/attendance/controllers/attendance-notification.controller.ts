import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { attendanceNotificationService, AttendanceNotificationService } from '../services/attendance-notification.service.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';

const bodySchema = z.object({
  employeeId: z.string().uuid(), employeeName: z.string().trim().min(1).max(300),
  type: z.enum(['in', 'out']), isException: z.boolean(), exceptionMinutes: z.number().int().min(0).max(1440).optional(),
}).strict();

export class AttendanceNotificationController extends BaseController {
  constructor(private service: AttendanceNotificationService = attendanceNotificationService) { super(); }
  notify = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = bodySchema.safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid attendance notification event');
      if (!req.user?.id) throw new ForbiddenError('Authentication required');
      const access = await getModuleAccess(req, 'attendance');
      if (req.user.employeeId !== body.data.employeeId && !access.global && !access.hasModule) throw new ForbiddenError('Attendance access required');
      return this.ok(res, await this.service.notify(body.data));
    } catch (error) { next(error); }
  };
}

export const attendanceNotificationController = new AttendanceNotificationController();
