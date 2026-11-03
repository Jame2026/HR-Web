import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from './base.controller.js';
import { notificationService, NotificationService } from '../services/notification.service.js';
import { getModuleAccess } from '../middleware/guards/module-access.middleware.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';

const schema = z.object({
  title: z.string().trim().min(1).max(500), message: z.string().max(4000).optional(),
  type: z.enum(['info', 'warning', 'success', 'error']).default('info'), source: z.string().trim().max(100).default('employees'),
  entity_id: z.string().uuid().nullable().optional(), recipient_user_id: z.string().max(255).nullable().optional(),
  branch_id: z.string().uuid().nullable().optional(),
}).strict();

export class NotificationController extends BaseController {
  constructor(private service: NotificationService = notificationService) { super(); }

  registerFcmToken = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = z.object({ token: z.string().trim().min(1).max(4096), device_type: z.string().trim().max(32).default('web') }).strict().safeParse(req.body);
      if (!body.success) throw new ValidationError('A valid push token is required');
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      return this.ok(res, await this.service.registerFcmToken(req.user.id, body.data.token, body.data.device_type));
    } catch (error) { next(error); }
  };

  create = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) throw new ValidationError('Invalid notification');
      const user = req.user;
      if (!user?.id) throw new ForbiddenError('Authenticated user is required');
      const access = await getModuleAccess(req, 'notifications');
      const isPersonal = Boolean(parsed.data.recipient_user_id);
      if (!access.global && !access.hasModule && (!isPersonal || parsed.data.recipient_user_id !== user.id)) {
        throw new ForbiddenError('Notification access required');
      }
      const branch_id = parsed.data.branch_id ?? (isPersonal ? null : user.branchId ?? null);
      return this.created(res, await this.service.create({ ...parsed.data, branch_id }));
    } catch (error) { next(error); }
  };
}

export const notificationController = new NotificationController();
