import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { BaseController } from '../../../../controllers/base.controller.js';
import { ValidationError } from '../../../../utils/http-error.js';
import { telegramBotService, TelegramBotService } from '../services/telegram-bot.service.js';

const exchangeSchema = z.object({ token: z.string().trim().min(1).max(200) }).strict();

export class TelegramBotController extends BaseController {
  constructor(private readonly service: TelegramBotService = telegramBotService) { super(); }

  status = async (_req: Request, res: Response, next: NextFunction) => {
    try { return this.ok(res, await this.service.status()); }
    catch (error) { next(error); }
  };

  exchange = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const body = exchangeSchema.safeParse(req.body);
      if (!body.success) throw new ValidationError('A bot token is required');
      return this.ok(res, await this.service.exchange(body.data.token), 'Telegram bot token updated');
    } catch (error) { next(error); }
  };
}

export const telegramBotController = new TelegramBotController();
