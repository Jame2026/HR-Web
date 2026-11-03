import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from './base.controller.js';
import { telegramService, TelegramService } from '../services/telegram.service.js';
import { ForbiddenError, ValidationError } from '../utils/http-error.js';

const messageSchema = z.object({
  message: z.string().trim().min(1).max(4096),
  buttonText: z.string().trim().min(1).max(80).optional(),
  buttonUrl: z.url().optional(),
  chat_id: z.string().trim().min(1).max(64).optional(),
}).strict();

export class TelegramController extends BaseController {
  constructor(private service: TelegramService = telegramService) { super(); }

  enabled = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, { enabled: await this.service.isActionNotificationsEnabled() }); }
    catch (error) { next(error); }
  };

  send = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = messageSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid Telegram message', input.error.flatten());
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      await this.service.sendActionNotification(input.data, { id: req.user.id, email: req.user.email });
      return this.ok(res, { sent: true });
    } catch (error) { next(error); }
  };
}

export const telegramController = new TelegramController();
