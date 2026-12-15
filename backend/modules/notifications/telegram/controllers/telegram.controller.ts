import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { timingSafeEqual } from 'node:crypto';
import { BaseController } from '../../../../controllers/base.controller.js';
import { env } from '../../../../config/env.js';
import { telegramService, TelegramService } from '../services/telegram.service.js';
import { ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { getModuleAccess } from '../../../../middleware/guards/module-access.middleware.js';

const messageSchema = z.object({
  message: z.string().trim().min(1).max(4096),
  buttonText: z.string().trim().min(1).max(80).optional(),
  buttonUrl: z.url().optional(),
  chat_id: z.string().trim().min(1).max(64).optional(),
}).strict();

export class TelegramController extends BaseController {
  constructor(private readonly service: TelegramService = telegramService) { super(); }

  enabled = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, { enabled: await this.service.isActionNotificationsEnabled() }); }
    catch (error) { next(error); }
  };

  send = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const input = messageSchema.safeParse(req.body);
      if (!input.success) throw new ValidationError('Invalid Telegram message', z.flattenError(input.error));
      if (!req.user?.id) throw new ForbiddenError('Authenticated user is required');
      const access = await getModuleAccess(req, 'notifications');
      if (!access.global && !access.hasModule) throw new ForbiddenError('Notification management access is required to post to Telegram');
      await this.service.sendActionNotification(input.data, { id: req.user.id, email: req.user.email });
      return this.ok(res, { sent: true });
    } catch (error) { next(error); }
  };

  webhook = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const secret = env.TELEGRAM_WEBHOOK_SECRET;
      const supplied = req.get('X-Telegram-Bot-Api-Secret-Token') || '';
      const expectedBytes = Buffer.from(secret);
      const suppliedBytes = Buffer.from(supplied);
      if (!secret) return res.status(503).json({ success: false, message: 'Telegram webhook is not configured' });
      if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) {
        return res.status(401).json({ success: false, message: 'Unauthorized' });
      }
      const update = req.body as { message?: { text?: string; chat?: { id?: number | string; type?: string }; from?: { username?: string } } };
      const message = update?.message;
      if (message?.chat?.type !== 'private' || !message.text?.startsWith('/start') || message.chat.id === undefined) return res.status(200).json({ ok: true });
      const chatId = String(message.chat.id);
      const username = message.from?.username?.replace(/^@+/, '').trim();
      const reply = username
        ? await this.service.linkEmployeeFromTelegram(username, chatId)
        : 'Please set a Telegram username, then send /start again so HR can link your account.';
      await this.service.sendMessageToChat(chatId, reply);
      return res.status(200).json({ ok: true });
    } catch (error) { next(error); }
  };
}

export const telegramController = new TelegramController();
