import crypto from 'node:crypto';
import { prisma } from '../../../config/database.js';
import { env } from '../../../config/env.js';
import { AppError } from '../../../utils/http-error.js';
import { logger } from '../../../config/logger.js';
import { checkRateLimit } from '../../../utils/rate-limit-db.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';

const PHONE_EMAIL_DOMAIN = '@phone.hrmsystem.local';
const OTP_EXPIRY_MINUTES = 5;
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

function toE164(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('855')) return `+${digits}`;
  if (digits.startsWith('0')) return `+855${digits.slice(1)}`;
  if (phone.trim().startsWith('+')) return `+${digits}`;
  return `+855${digits}`;
}

function isPhoneSyntheticEmail(email?: string | null): boolean {
  return !!email && email.toLowerCase().endsWith(PHONE_EMAIL_DOMAIN);
}

function syntheticEmailToPhone(email: string): string {
  return email.slice(0, -PHONE_EMAIL_DOMAIN.length);
}

interface TelegramSettings {
  botToken: string;
  otpChatId: string | null;
  gatewayToken: string | null;
  otpEnabled: boolean;
}

async function loadTelegramSettings(): Promise<TelegramSettings> {
  const keys = ['telegram_bot_token', 'telegram_otp_chat_id', 'telegram_group_chat_id', 'telegram_gateway_token', 'telegram_otp_enabled'];
  const rows = await prisma.system_settings.findMany({ where: { key: { in: keys } } });
  const map: Record<string, string> = {};
  rows.forEach((r) => {
    if (r.value != null) map[r.key] = r.value;
  });

  return {
    botToken: env.TELEGRAM_BOT_TOKEN || map.telegram_bot_token?.trim() || '',
    otpChatId: map.telegram_otp_chat_id?.trim() || map.telegram_group_chat_id?.trim() || env.TELEGRAM_CHAT_ID || null,
    gatewayToken: map.telegram_gateway_token?.trim() || null,
    otpEnabled: map.telegram_otp_enabled !== 'false',
  };
}

async function sendTelegramMessage(botToken: string, chatId: string, text: string): Promise<boolean> {
  try {
    const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    });
    const data: any = await res.json().catch(() => ({}));
    return res.ok && data?.ok === true;
  } catch (err: any) {
    logger.warn('[OTP] Telegram send failed:', err?.message || err);
    return false;
  }
}

export class OtpService {
  /**
   * Sends a sign-in verification code via Telegram (personal chat, then group),
   * falling back to Telegram Gateway and finally email. Ported from the
   * send-otp edge function, backed by the public.email_otps table.
   */
  async send(identifierRaw: string, clientIp = 'unknown-ip') {
    const raw = (identifierRaw || '').trim();
    if (!raw) throw new AppError('Email or phone number is required', 400);

    const isPhone = isPhoneSyntheticEmail(raw) || !raw.includes('@');
    const cleanPhoneDigits = isPhone ? normalizePhone(isPhoneSyntheticEmail(raw) ? syntheticEmailToPhone(raw) : raw) : undefined;
    const normalizedEmail = isPhone
      ? isPhoneSyntheticEmail(raw)
        ? raw.toLowerCase()
        : `${cleanPhoneDigits}${PHONE_EMAIL_DOMAIN}`
      : raw.toLowerCase();

    const ipLimit = await checkRateLimit(`otp:ip:${clientIp}`, 10, 600);
    if (!ipLimit.allowed) {
      throw new AppError(`Too many requests. Please wait ${ipLimit.retryAfterSeconds} seconds.`, 429);
    }
    const cooldown = await checkRateLimit(`otp:cooldown:${normalizedEmail}`, 1, 60);
    if (!cooldown.allowed) {
      throw new AppError(
        `Please wait ${cooldown.retryAfterSeconds} seconds before requesting another code.`,
        429
      );
    }
    const targetLimit = await checkRateLimit(`otp:target:${normalizedEmail}`, 4, 900);
    if (!targetLimit.allowed) {
      throw new AppError(
        `Too many OTP requests for this account. Please wait ${Math.ceil(targetLimit.retryAfterSeconds / 60)} minutes before trying again.`,
        429
      );
    }

    const settings = await loadTelegramSettings();

    if (isPhone && !settings.otpEnabled) {
      const err: any = new AppError(
        'Phone number OTP via Telegram bot is currently disabled by administrator. Please log in using your email and password.',
        403
      );
      throw err;
    }

    // Resolve the account: employee-linked user by email, or synthetic phone email
    let account = await prisma.users.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' }, deleted_at: null },
    });

    if (!account && cleanPhoneDigits) {
      const variants = [
        `${cleanPhoneDigits}${PHONE_EMAIL_DOMAIN}`.toLowerCase(),
        `0${cleanPhoneDigits.replace(/^0+/, '')}${PHONE_EMAIL_DOMAIN}`.toLowerCase(),
      ];
      account = await prisma.users.findFirst({
        where: { email: { in: variants }, deleted_at: null },
      });
    }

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
      const sent = await this.deliverPhoneOtp(account.id, account.raw_user_meta_data, normalizedEmail, cleanPhoneDigits!, otp, settings);
      if (sent) {
        return { success: true, channel: sent, message: 'Verification code sent' };
      }
      throw new AppError('Failed to deliver verification code. Please try again or contact your administrator.', 500);
    }

    await this.deliverEmailOtp(normalizedEmail, otp);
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
      emailVariants.push(`${stripped}${PHONE_EMAIL_DOMAIN}`.toLowerCase());
      emailVariants.push(`0${stripped}${PHONE_EMAIL_DOMAIN}`.toLowerCase());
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

  private async deliverPhoneOtp(
    userId: string,
    userMetadata: any,
    normalizedEmail: string,
    cleanPhone: string,
    otp: string,
    settings: TelegramSettings
  ): Promise<string | null> {
    const e164Phone = toE164(cleanPhone);
    if (!settings.botToken) return null;

    // Resolve display name from the employee record
    const stripped = cleanPhone.replace(/^0+/, '');
    const employee = await prisma.employees.findFirst({
      where: {
        deleted_at: null,
        OR: [
          { phone: cleanPhone },
          { phone: `0${stripped}` },
          { phone: stripped },
          { phone: `855${stripped}` },
        ],
      },
      select: { first_name: true, last_name: true },
    });
    const displayName =
      (employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : '') ||
      userMetadata?.display_name ||
      (userMetadata?.first_name ? `${userMetadata.first_name} ${userMetadata.last_name || ''}`.trim() : '') ||
      cleanPhone;

    // 1. Personal Telegram chat, if connected
    let userChatId: string | null = userMetadata?.telegram_chat_id ? String(userMetadata.telegram_chat_id) : null;
    if (!userChatId) {
      const phoneVariants = [`tg_chat_${cleanPhone}`, `tg_chat_0${cleanPhone}`, `tg_chat_${stripped}`];
      const rows = await prisma.system_settings.findMany({ where: { key: { in: phoneVariants } } });
      const hit = rows.find((r) => r.value);
      if (hit?.value) {
        userChatId = hit.value.trim();
        await prisma.users.update({
          where: { id: userId },
          data: {
            raw_user_meta_data: {
              ...(userMetadata || {}),
              telegram_chat_id: userChatId,
            },
          },
        });
      }
    }

    let sent = 0;
    if (userChatId) {
      const ok = await sendTelegramMessage(
        settings.botToken,
        userChatId,
        `🔐 <b>HRM_OPS Sign-In Code</b>\n\nYour verification code is: <code>${otp}</code>\n\n⏱ This code expires in ${OTP_EXPIRY_MINUTES} minutes.\n⚠️ Do not share this code with anyone.`
      );
      if (ok) sent += 1;
    }

    if (settings.otpChatId) {
      const ok = await sendTelegramMessage(
        settings.botToken,
        settings.otpChatId,
        `🔐 <b>HRM_OPS Login Verification Code</b>\n\n👤 <b>User:</b> ${displayName}\n📱 <b>Phone:</b> ${e164Phone}\n🔑 <b>Verification Code:</b> <code>${otp}</code>\n\n⏱ Expires in ${OTP_EXPIRY_MINUTES} minutes.`
      );
      if (ok) sent += 1;
    }

    if (sent > 0) return 'telegram';

    // 2. Telegram Gateway fallback (official paid API)
    if (settings.gatewayToken) {
      try {
        const res = await fetch('https://gatewayapi.telegram.org/sendVerificationMessage', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${settings.gatewayToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ phone_number: e164Phone, code: otp, ttl: OTP_EXPIRY_MINUTES * 60 }),
        });
        const data: any = await res.json().catch(() => ({}));
        if (res.ok && data?.ok) return 'telegram_gateway';
      } catch (err: any) {
        logger.warn('[OTP] Telegram Gateway failed:', err?.message || err);
      }
    }

    return null;
  }

  private async deliverEmailOtp(email: string, otp: string) {
    try {
      const { transporter, from } = await createSmtpTransporter();
      await transporter.sendMail({
        from,
        to: email,
        subject: 'Your HRM_OPS Sign-In Code',
        html: `<p>Your verification code is: <b>${otp}</b></p><p>This code expires in ${OTP_EXPIRY_MINUTES} minutes. Do not share it with anyone.</p>`,
      });
    } catch (err: any) {
      logger.error('[OTP] Failed to send OTP email:', err?.message || err);
      throw new AppError('Failed to send verification code. Please try again later.', 500);
    }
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
