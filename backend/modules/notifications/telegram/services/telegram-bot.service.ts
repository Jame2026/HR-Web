import { env } from '../../../../config/env.js';
import { prisma } from '../../../../config/database.js';
import { AppError, ValidationError } from '../../../../utils/http-error.js';

const TOKEN_KEY = 'telegram_bot_token';
const TOKEN_FORMAT = /^\d{5,15}:[\w-]{30,64}$/;

/** The token saved in Settings wins; TELEGRAM_BOT_TOKEN in the environment is the fallback. */
export async function resolveTelegramBotToken(): Promise<string> {
  const row = await prisma.system_settings.findUnique({ where: { key: TOKEN_KEY }, select: { value: true } });
  return row?.value?.trim() || env.TELEGRAM_BOT_TOKEN || '';
}

async function callBot<T>(token: string, method: string, body: object = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(8000),
    });
  } catch {
    // The request URL contains the token, so never pass the raw fetch error on.
    throw new AppError('Could not reach Telegram', 504);
  }
  const result = await response.json().catch(() => null) as { ok?: boolean; result?: T; description?: string } | null;
  if (!response.ok || !result?.ok) throw new AppError(result?.description || `Telegram API returned ${response.status}`, 502);
  return result.result as T;
}

type BotProfile = { id: number; username?: string; first_name?: string };
const profile = (me: BotProfile) => ({ id: me.id, username: me.username ?? null, name: me.first_name ?? null });

export class TelegramBotService {
  /** Which token is active and which bot it belongs to. Never returns the token itself. */
  async status() {
    const stored = (await prisma.system_settings.findUnique({ where: { key: TOKEN_KEY }, select: { value: true } }))?.value?.trim();
    const token = stored || env.TELEGRAM_BOT_TOKEN;
    const source = stored ? 'settings' : token ? 'env' : null;
    if (!token) return { configured: false, source, bot: null, error: null };
    try {
      return { configured: true, source, bot: profile(await callBot<BotProfile>(token, 'getMe')), error: null };
    } catch (error) {
      return { configured: true, source, bot: null, error: (error as Error).message };
    }
  }

  /** Verifies a new token with Telegram, saves it, and points that bot's webhook at this server. */
  async exchange(rawToken: string) {
    const token = rawToken.trim();
    if (!TOKEN_FORMAT.test(token)) throw new ValidationError('This does not look like a Telegram bot token');
    let me: BotProfile;
    try { me = await callBot<BotProfile>(token, 'getMe'); }
    catch (error) { throw new ValidationError(`Telegram rejected this bot token: ${(error as Error).message}`); }
    await prisma.system_settings.upsert({
      where: { key: TOKEN_KEY },
      create: { key: TOKEN_KEY, value: token, type: 'string' },
      update: { value: token, updated_at: new Date() },
    });
    return { bot: profile(me), webhook: await this.registerWebhook(token) };
  }

  private async registerWebhook(token: string) {
    if (!env.TELEGRAM_WEBHOOK_SECRET) return { registered: false, message: 'TELEGRAM_WEBHOOK_SECRET is not set, so the /start account-linking webhook was not registered.' };
    const url = `${env.APP_URL}/api/v1/notifications/telegram/webhook`;
    if (!url.startsWith('https://')) return { registered: false, message: 'Telegram webhooks need an https APP_URL, so the webhook was not registered.' };
    try {
      await callBot(token, 'setWebhook', { url, secret_token: env.TELEGRAM_WEBHOOK_SECRET, allowed_updates: ['message'] });
      return { registered: true, message: null };
    } catch (error) {
      return { registered: false, message: `Webhook registration failed: ${(error as Error).message}` };
    }
  }
}

export const telegramBotService = new TelegramBotService();
