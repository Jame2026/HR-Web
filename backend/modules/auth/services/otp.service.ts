import crypto from 'node:crypto';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { checkRateLimit } from '../../../utils/rate-limit-db.js';
import { deliverPhoneOtp, deliverEmailOtp, OTP_EXPIRY_MINUTES, type TelegramSettings } from './otp-delivery.js';
import { phoneLoginVariants } from './auth-identifiers.js';

const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';
const OTP_MAX_ATTEMPTS = 5;

function generateOTP(): string {
  const bytes = crypto.randomBytes(6);
  return Array.from(bytes, (b) => b % 10).join('');
}

function hashOTP(otp: string): string {
  return crypto.createHash('sha256').update(otp).digest('hex');
}

function normalizePhone(phone: string): string {
  let digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('855') && digits.length >= 11) {
    digits = '0' + digits.slice(3);
  }
  return digits;
}

function isPhoneSyntheticEmail(email?: string | null): boolean {
  return !!email && email.toLowerCase().endsWith(PHONE_EMAIL_DOMAIN);
}

function syntheticEmailToPhone(email: string): string {
  return email.slice(0, -PHONE_EMAIL_DOMAIN.length);
}

function otpTarget(identifierRaw: string) {
  const raw = (identifierRaw || '').trim();
  if (!raw) throw new AppError('Email or phone number is required', 400);
  const isSyntheticEmail = isPhoneSyntheticEmail(raw);
  const isPhone = isSyntheticEmail || !raw.includes('@');
  const phoneInput = isSyntheticEmail ? syntheticEmailToPhone(raw) : raw;
  const cleanPhoneDigits = isPhone ? normalizePhone(phoneInput) : undefined;
  const normalizedEmail = isPhone && !isSyntheticEmail ? `${cleanPhoneDigits}${PHONE_EMAIL_DOMAIN}` : raw.toLowerCase();
  return { isPhone, cleanPhoneDigits, normalizedEmail };
}

async function assertOtpSendLimits(clientIp: string, email: string): Promise<void> {
  const ipLimit = await checkRateLimit(`otp:ip:${clientIp}`, 10, 600);
  if (!ipLimit.allowed) throw new AppError(`Too many requests. Please wait ${ipLimit.retryAfterSeconds} seconds.`, 429);
  const cooldown = await checkRateLimit(`otp:cooldown:${email}`, 1, 60);
  if (!cooldown.allowed) throw new AppError(`Please wait ${cooldown.retryAfterSeconds} seconds before requesting another code.`, 429);
  const targetLimit = await checkRateLimit(`otp:target:${email}`, 4, 900);
  if (!targetLimit.allowed) throw new AppError(`Too many OTP requests for this account. Please wait ${Math.ceil(targetLimit.retryAfterSeconds / 60)} minutes before trying again.`, 429);
}

async function findOtpAccount(email: string, phone: string | undefined) {
  const account = await prisma.users.findFirst({ where: { email: { equals: email, mode: 'insensitive' }, deleted_at: null } });
  if (account || !phone) return account;
  const variants = phoneLoginVariants(phone);
  if (!variants) return null;
  return prisma.users.findFirst({ where: { deleted_at: null, OR: [
    { email: { in: variants.emails } },
    { phone: { in: variants.phones } },
  ] } });
}

async function loadTelegramSettings(): Promise<TelegramSettings> {
  const keys = ['telegram_bot_token', 'telegram_otp_chat_id', 'telegram_group_chat_id', 'telegram_gateway_token', 'telegram_otp_enabled'];
  const rows = await prisma.system_settings.findMany({ where: { key: { in: keys } } });
  const map: Record<string, string> = {};
  rows.forEach((r) => {
    if (r.value != null) map[r.key] = r.value;
  });

  return {
    botToken: map.telegram_bot_token?.trim() || env.TELEGRAM_BOT_TOKEN || '',
    otpChatId: map.telegram_otp_chat_id?.trim() || map.telegram_group_chat_id?.trim() || env.TELEGRAM_CHAT_ID || null,
    gatewayToken: map.telegram_gateway_token?.trim() || null,
    otpEnabled: map.telegram_otp_enabled !== 'false',
  };
}

export class OtpService {
  /**
   * Sends a sign-in verification code via Telegram (personal chat, then group),
   * falling back to Telegram Gateway and finally email. Ported from the
   * send-otp edge function, backed by the public.email_otps table.
   */
  async send(identifierRaw: string, clientIp = 'unknown-ip') {
    const { isPhone, cleanPhoneDigits, normalizedEmail } = otpTarget(identifierRaw);
    await assertOtpSendLimits(clientIp, normalizedEmail);
    const settings = await loadTelegramSettings();

    if (isPhone && !settings.otpEnabled) {
      const err: any = new AppError(
        'Phone number OTP via Telegram bot is currently disabled by administrator. Please log in using your email and password.',
        403
      );
      throw err;
    }

    const account = await findOtpAccount(normalizedEmail, cleanPhoneDigits);
    if (!account) {
      throw new AppError(
        isPhone ? 'No account found with this phone number' : 'No account found with this email',
        404
      );
    }

    const otp = generateOTP();
    const otpHash = hashOTP(otp);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await prisma.email_otps.deleteMany({
      where: { email: normalizedEmail, verified: false },
    });
    await prisma.email_otps.create({
      data: {
        user_id: account.id,
        email: normalizedEmail,
        otp_hash: otpHash,
        expires_at: expiresAt,
      },
    });
    await this.cleanupExpiredOtps();

    if (isPhone) {
      const sent = await deliverPhoneOtp(account.id, account.raw_user_meta_data, normalizedEmail, cleanPhoneDigits!, otp, settings);
      if (sent) {
        return { success: true, channel: sent, message: 'Verification code sent' };
      }
      throw new AppError('Failed to deliver verification code. Please try again or contact your administrator.', 500);
    }

    await deliverEmailOtp(normalizedEmail, otp);
    return { success: true, channel: 'email', message: 'Verification code sent to your email' };
  }

  /**
   * Verifies a submitted code (ported from the verify-otp edge function).
   */
  async verify(identifierRaw: string, otpRaw: string, clientIp = 'unknown-ip') {
    const raw = (identifierRaw || '').trim();
    if (!raw) throw new AppError('Email or phone number is required', 400);
    const submittedOtp = (otpRaw || '').trim();
    if (!submittedOtp) throw new AppError('OTP code is required', 400);

    const ipLimit = await checkRateLimit(`verify-otp:ip:${clientIp}`, 20, 600);
    if (!ipLimit.allowed) {
      throw new AppError(`Too many attempts. Please wait ${ipLimit.retryAfterSeconds} seconds.`, 429);
    }

    const isPhone = isPhoneSyntheticEmail(raw) || !raw.includes('@');
    let normalizedEmail = raw.toLowerCase();
    if (isPhone && !isPhoneSyntheticEmail(raw)) {
      normalizedEmail = `${normalizePhone(raw)}${PHONE_EMAIL_DOMAIN}`;
    }

    const emailVariants = [normalizedEmail];
    if (isPhone) {
      const cleanDigits = syntheticEmailToPhone(normalizedEmail);
      const stripped = cleanDigits.replace(/^0+/, '');
      emailVariants.push(`${stripped}${PHONE_EMAIL_DOMAIN}`.toLowerCase(), `0${stripped}${PHONE_EMAIL_DOMAIN}`.toLowerCase());
    }

    const record = await prisma.email_otps.findFirst({
      where: {
        email: { in: Array.from(new Set(emailVariants)) },
        verified: false,
        expires_at: { gt: new Date() },
      },
      orderBy: { created_at: 'desc' },
    });

    if (!record) {
      throw new AppError('OTP expired or not found. Please request a new code.', 400);
    }
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await prisma.email_otps.update({ where: { id: record.id }, data: { verified: true } });
      throw new AppError('Too many failed attempts. Please request a new code.', 400);
    }

    if (hashOTP(submittedOtp) !== record.otp_hash) {
      const attempts = record.attempts + 1;
      await prisma.email_otps.update({ where: { id: record.id }, data: { attempts } });
      const remaining = OTP_MAX_ATTEMPTS - attempts;
      if (remaining <= 0) {
        throw new AppError('Too many failed attempts. Please request a new code.', 400);
      }
      throw new AppError(`Invalid code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`, 400);
    }

    await prisma.email_otps.update({ where: { id: record.id }, data: { verified: true } });
    return { success: true, message: 'OTP verified successfully' };
  }

  private async cleanupExpiredOtps() {
    try {
      await prisma.$executeRaw`SELECT public.cleanup_expired_otps()`;
    } catch {
      // RPC may not exist on older databases; expiration is enforced on read
    }
  }
}

export const otpService = new OtpService();
