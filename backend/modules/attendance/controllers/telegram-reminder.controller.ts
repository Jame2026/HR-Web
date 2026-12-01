import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../controllers/base.controller.js';
import { getModuleAccess } from '../../../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../../../utils/http-error.js';
import { attendanceRemindersEnabled, telegramAttendanceReminderService, TelegramAttendanceReminderService } from '../services/telegram-attendance-reminder.service.js';

const sendSchema = z.object({
  type: z.enum(['check_in', 'check_out']),
  employeeId: z.uuid().optional(),
  branchId: z.uuid().optional(),
}).strict();

/** Branch-limited attendance roles are pinned to their own branch; company-wide roles may pick one. */
async function reminderBranch(req: Request, requested?: string) {
  const access = await getModuleAccess(req, 'attendance');
  if (!access.global && !access.hasModule) throw new ForbiddenError('Attendance access is required');
  if (access.branchId && requested && requested !== access.branchId) throw new ForbiddenError('You can only send reminders to your own branch');
  return access.branchId || requested;
}

export class TelegramReminderController extends BaseController {
  constructor(private readonly service: TelegramAttendanceReminderService = telegramAttendanceReminderService) { super(); }

  overview = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const requested = typeof req.query.branchId === 'string' ? req.query.branchId : undefined;
      if (requested && !z.uuid().safeParse(requested).success) throw new ValidationError('Invalid branch ID');
      const branchId = await reminderBranch(req, requested);
      const [enabled, recipients] = await Promise.all([attendanceRemindersEnabled(), this.service.recipients(branchId)]);
      return this.ok(res, { enabled, recipients });
    } catch (error) { next(error); }
  };

  send = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = sendSchema.safeParse(req.body);
      if (!body.success) throw new ValidationError('Invalid reminder request', z.flattenError(body.error));
      const branchId = await reminderBranch(req, body.data.branchId);
      return this.ok(res, await this.service.sendNow(body.data.type, { employeeId: body.data.employeeId, branchId }));
    } catch (error) { next(error); }
  };
}

export const telegramReminderController = new TelegramReminderController();
