import { env } from '../../../../config/env.js';
import { prisma } from '../../../../config/database.js';
import { logger } from '../../../../config/logger.js';
import { AppError, ForbiddenError, ValidationError } from '../../../../utils/http-error.js';
import { resolveTelegramBotToken } from './telegram-bot.service.js';

export interface TelegramActionInput {
  message: string;
  buttonText?: string;
  buttonUrl?: string;
  chat_id?: string;
}

function stripTags(message: string): string {
  let result = '';
  let position = 0;
  while (position < message.length) {
    const start = message.indexOf('<', position);
    if (start === -1) break;
    const end = message.indexOf('>', start + 1);
    if (end === -1) break;
    result += message.slice(position, start);
    position = end + 1;
  }
  return result + message.slice(position);
}

function buildActionButton(input: TelegramActionInput) {
  if (!input.buttonText || !input.buttonUrl) return undefined;
  const target = new URL(input.buttonUrl);
  const appOrigin = env.FRONTEND_URL ? new URL(env.FRONTEND_URL).origin : null;
  if (target.protocol !== 'https:' || !appOrigin || target.origin !== appOrigin) return undefined;
  return { inline_keyboard: [[{ text: input.buttonText, url: target.toString() }]] };
}

export class TelegramService {
  async setting(key: string): Promise<string | null> {
    const row = await prisma.system_settings.findUnique({ where: { key }, select: { value: true } });
    return row?.value?.trim() || null;
  }

  async isAdministrator(userId: string, email?: string | null): Promise<boolean> {
    const assignment = await prisma.user_role_assignments.findFirst({
      where: { deleted_at: null, OR: [{ user_id: userId }, ...(email ? [{ email: { equals: email, mode: 'insensitive' as const } }] : [])] },
      include: { app_roles: true }, orderBy: { updated_at: 'desc' },
    });
    return Boolean(assignment?.app_roles?.is_admin);
  }

  async isActionNotificationsEnabled() {
    return (await this.setting('telegram_notify_enabled')) === 'true';
  }

  async sendMessageToChat(chatId: string, message: string) {
    const botToken = await resolveTelegramBotToken();
    if (!botToken) throw new AppError('Telegram bot is not configured', 501);
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ chat_id: chatId, text: message, disable_web_page_preview: true }),
    });
    const result = await response.json().catch(() => null) as { ok?: boolean; description?: string } | null;
    if (!response.ok || !result?.ok) throw new AppError(result?.description || `Telegram API returned ${response.status}`, 502);
  }

  async linkEmployeeFromTelegram(username: string, chatId: string) {
    const employees = await prisma.employees.findMany({
      where: { deleted_at: null, telegram_username: { equals: username.replace(/^@+/, ''), mode: 'insensitive' } },
      select: { id: true, telegram_chat_id: true }, take: 2,
    });
    if (employees.length !== 1) {
      return employees.length > 1
        ? 'More than one employee record uses this Telegram username. Please ask HR to correct the duplicate usernames.'
        : 'I could not find this Telegram username in HR. Please ask HR to add your username, then send /start again.';
    }
    const employee = employees[0];
    if (employee.telegram_chat_id === chatId) return 'Your Telegram account is already linked to your employee record.';
    if (employee.telegram_chat_id) return 'This employee record is already linked to another Telegram account. Please contact HR to change it.';
    const conflict = await prisma.employees.findFirst({ where: { telegram_chat_id: chatId, deleted_at: null, id: { not: employee.id } }, select: { id: true } });
    if (conflict) return 'This Telegram account is already linked to another employee. Please contact HR.';
    await prisma.employees.update({ where: { id: employee.id }, data: { telegram_chat_id: chatId } });
    return 'Your Telegram account is linked to your employee record. You can now receive HR attendance reminders from this bot.';
  }

  async sendActionNotification(input: TelegramActionInput, actor: { id: string; email?: string | null }) {
    if (!await this.isActionNotificationsEnabled()) {
      throw new AppError('Telegram notifications are disabled', 503);
    }
    const botToken = await resolveTelegramBotToken();
    if (!botToken) throw new AppError('Telegram bot is not configured', 501);
    const otpChat = await this.setting('telegram_otp_chat_id');
    const notificationChat = (await this.setting('telegram_notifications_chat_id')) || env.TELEGRAM_CHAT_ID;
    const chatId = input.chat_id || notificationChat;
    if (!chatId) throw new AppError('Telegram notifications chat is not configured', 501);
    if (chatId === otpChat || chatId === '-5356924617') throw new ValidationError('Action notifications cannot be sent to the OTP chat');
    if (input.chat_id && input.chat_id !== notificationChat && !await this.isAdministrator(actor.id, actor.email)) {
      throw new ForbiddenError('Telegram chat override requires an administrator role');
    }

    const replyMarkup = buildActionButton(input);
    const send = async (markup?: typeof replyMarkup, plain = false) => {
      let response: Response;
      try {
        response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
          body: JSON.stringify({ chat_id: chatId, text: plain ? stripTags(input.message) : input.message,
            ...(plain ? {} : { parse_mode: 'HTML' }), disable_web_page_preview: true, ...(markup ? { reply_markup: markup } : {}) }),
        });
      } catch { throw new AppError('Telegram request timed out or failed', 504); }
      const body = await response.json().catch(() => null) as { ok?: boolean; description?: string } | null;
      return { ok: response.ok && body?.ok === true, description: body?.description || 'Telegram API error' };
    };
    let result = await send(replyMarkup);
    if (!result.ok && replyMarkup) result = await send();
    if (!result.ok && result.description.includes("can't parse entities")) result = await send(undefined, true);
    if (!result.ok) throw new AppError(result.description, 502);
  }

  /**
   * Sends a Telegram notification to the configured channel/group.
   * The bot token comes from resolveTelegramBotToken(); the chat from the override, env, or system_settings.
   */
  async sendNotification(message: string, chatIdOverride?: string): Promise<void> {
    try {
      const botToken = await resolveTelegramBotToken();
      let targetChatId = chatIdOverride || env.TELEGRAM_CHAT_ID;

      if (!targetChatId) {
        const notifSetting = await prisma.system_settings.findUnique({
          where: { key: 'telegram_notifications_chat_id' },
        });
        if (notifSetting?.value) {
          targetChatId = notifSetting.value.trim();
        } else {
          const legacySetting = await prisma.system_settings.findUnique({
            where: { key: 'telegram_group_chat_id' },
          });
          if (legacySetting?.value) {
            targetChatId = legacySetting.value.trim();
          }
        }
      }

      if (!botToken || !targetChatId) {
        logger.warn('[Telegram] Missing bot token or target chat ID in environment/database.');
        return;
      }

      const url = `https://api.telegram.org/bot${botToken}/sendMessage`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          chat_id: targetChatId,
          text: message,
          parse_mode: 'HTML',
          disable_web_page_preview: true,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        logger.warn(`[Telegram] Failed to send message: ${res.status} ${errText}`);
      }
    } catch (err: any) {
      logger.warn('[Telegram] Error sending notification:', err?.message || err);
    }
  }
}

export const telegramService = new TelegramService();
export const sendTelegramNotification = (msg: string, chatId?: string) => telegramService.sendNotification(msg, chatId);
