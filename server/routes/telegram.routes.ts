import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { AppError, ForbiddenError, ValidationError } from '../utils/http-error.js';

const router = Router();
router.use(authenticate);

const messageSchema = z.object({
  message: z.string().trim().min(1).max(4096),
  buttonText: z.string().trim().min(1).max(80).optional(),
  buttonUrl: z.url().optional(),
  chat_id: z.string().trim().min(1).max(64).optional(),
}).strict();

async function setting(key: string): Promise<string | null> {
  const row = await prisma.system_settings.findUnique({ where: { key }, select: { value: true } });
  return row?.value?.trim() || null;
}

async function canOverrideChat(req: Parameters<typeof authenticate>[0]): Promise<boolean> {
  if (!req.user?.id) return false;
  const assignment = await prisma.user_role_assignments.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { user_id: req.user.id },
        ...(req.user.email ? [{ email: { equals: req.user.email, mode: 'insensitive' as const } }] : []),
      ],
    },
    include: { app_roles: true },
    orderBy: { updated_at: 'desc' },
  });
  return Boolean(assignment?.app_roles?.is_admin);
}

router.get('/enabled', async (_req, res, next) => {
  try {
    res.json({ success: true, data: { enabled: (await setting('telegram_notify_enabled')) !== 'false' } });
  } catch (error) { next(error); }
});

router.post('/send', async (req, res, next) => {
  try {
    const parsed = messageSchema.safeParse(req.body);
    if (!parsed.success) throw new ValidationError('Invalid Telegram message', parsed.error.flatten());
    const input = parsed.data;
    const botToken = env.TELEGRAM_BOT_TOKEN;
    if (!botToken) throw new AppError('Telegram bot is not configured', 501);

    const otpChat = await setting('telegram_otp_chat_id');
    const notificationChat = (await setting('telegram_notifications_chat_id')) || env.TELEGRAM_CHAT_ID;
    const chatId = input.chat_id || notificationChat;
    if (!chatId) throw new AppError('Telegram notifications chat is not configured', 501);
    if (chatId === otpChat || chatId === '-5356924617') {
      throw new ValidationError('Action notifications cannot be sent to the OTP chat');
    }
    if (input.chat_id && input.chat_id !== notificationChat && !(await canOverrideChat(req))) {
      throw new ForbiddenError('Telegram chat override requires an administrator role');
    }

    let replyMarkup: { inline_keyboard: { text: string; url: string }[][] } | undefined;
    if (input.buttonText && input.buttonUrl) {
      const target = new URL(input.buttonUrl);
      const appOrigin = env.FRONTEND_URL ? new URL(env.FRONTEND_URL).origin : null;
      if (target.protocol === 'https:' && appOrigin && target.origin === appOrigin) {
        replyMarkup = { inline_keyboard: [[{ text: input.buttonText, url: target.toString() }]] };
      }
    }

    const send = async (markup?: typeof replyMarkup, plain = false) => {
      let response: Response;
      try {
        response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(8000),
          body: JSON.stringify({
            chat_id: chatId,
            text: plain ? input.message.replace(/<[^>]*>/g, '') : input.message,
            ...(plain ? {} : { parse_mode: 'HTML' }),
            disable_web_page_preview: true,
            ...(markup ? { reply_markup: markup } : {}),
          }),
        });
      } catch {
        throw new AppError('Telegram request timed out or failed', 504);
      }
      const body = await response.json().catch(() => null) as { ok?: boolean; description?: string } | null;
      return { ok: response.ok && body?.ok === true, description: body?.description || 'Telegram API error' };
    };

    let result = await send(replyMarkup);
    if (!result.ok && replyMarkup) result = await send();
    if (!result.ok && result.description.includes("can't parse entities")) result = await send(undefined, true);
    if (!result.ok) throw new AppError(result.description, 502);
    res.json({ success: true, data: { sent: true } });
  } catch (error) { next(error); }
});

export const telegramRoutes = router;
