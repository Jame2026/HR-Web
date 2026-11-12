import { prisma } from '../../../config/database.js';
import { logger } from '../../../config/logger.js';
import { AppError } from '../../../utils/http-error.js';
import { createSmtpTransporter } from '../../../services/smtp.service.js';

export const OTP_EXPIRY_MINUTES = 5;

function toE164(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.startsWith('855')) return `+${digits}`;
  if (digits.startsWith('0')) return `+855${digits.slice(1)}`;
  if (phone.trim().startsWith('+')) return `+${digits}`;
  return `+855${digits}`;
}

export interface TelegramSettings {
  botToken: string;
  otpChatId: string | null;
  gatewayToken: string | null;
  otpEnabled: boolean;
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

export async function deliverPhoneOtp(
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

export async function deliverEmailOtp(email: string, otp: string) {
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

