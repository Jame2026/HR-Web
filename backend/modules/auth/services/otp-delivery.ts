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

async function phoneDisplayName(cleanPhone: string, userMetadata: any): Promise<string> {
  const stripped = cleanPhone.replace(/^0+/, '');
  const employee = await prisma.employees.findFirst({
    where: { deleted_at: null, OR: [{ phone: cleanPhone }, { phone: `0${stripped}` }, { phone: stripped }, { phone: `855${stripped}` }] },
    select: { first_name: true, last_name: true },
  });
  return (employee ? `${employee.first_name || ''} ${employee.last_name || ''}`.trim() : '') ||
    userMetadata?.display_name ||
    (userMetadata?.first_name ? `${userMetadata.first_name} ${userMetadata.last_name || ''}`.trim() : '') || cleanPhone;
}

async function userTelegramChatId(userId: string, userMetadata: any, cleanPhone: string): Promise<string | null> {
  if (userMetadata?.telegram_chat_id) return String(userMetadata.telegram_chat_id);
  const stripped = cleanPhone.replace(/^0+/, '');
  const phoneVariants = [`tg_chat_${cleanPhone}`, `tg_chat_0${cleanPhone}`, `tg_chat_${stripped}`];
  const rows = await prisma.system_settings.findMany({ where: { key: { in: phoneVariants } } });
  const chatId = rows.find((row) => row.value)?.value?.trim();
  if (!chatId) return null;
  await prisma.users.update({ where: { id: userId }, data: { raw_user_meta_data: { ...(userMetadata || {}), telegram_chat_id: chatId } } });
  return chatId;
}

async function sendGatewayOtp(e164Phone: string, otp: string, token: string | null): Promise<boolean> {
  if (!token) return false;
  try {
    const res = await fetch('https://gatewayapi.telegram.org/sendVerificationMessage', {
      method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone_number: e164Phone, code: otp, ttl: OTP_EXPIRY_MINUTES * 60 }),
    });
    const data: any = await res.json().catch(() => ({}));
    return res.ok && Boolean(data?.ok);
  } catch (err: any) {
    logger.warn('[OTP] Telegram Gateway failed:', err?.message || err);
    return false;
  }
}

async function sendBotOtp(userId: string, userMetadata: any, cleanPhone: string, e164Phone: string, otp: string, settings: TelegramSettings): Promise<boolean> {
  if (!settings.botToken) return false;
  const displayName = await phoneDisplayName(cleanPhone, userMetadata);
  const userChatId = await userTelegramChatId(userId, userMetadata, cleanPhone);
  const personalSent = userChatId ? await sendTelegramMessage(settings.botToken, userChatId,
    `🔐 <b>HRM_OPS Sign-In Code</b>\n\nYour verification code is: <code>${otp}</code>\n\n⏱ This code expires in ${OTP_EXPIRY_MINUTES} minutes.\n⚠️ Do not share this code with anyone.`) : false;
  const groupSent = settings.otpChatId ? await sendTelegramMessage(settings.botToken, settings.otpChatId,
    `🔐 <b>HRM_OPS Login Verification Code</b>\n\n👤 <b>User:</b> ${displayName}\n📱 <b>Phone:</b> ${e164Phone}\n🔑 <b>Verification Code:</b> <code>${otp}</code>\n\n⏱ Expires in ${OTP_EXPIRY_MINUTES} minutes.`) : false;
  return personalSent || groupSent;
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
  if (await sendBotOtp(userId, userMetadata, cleanPhone, e164Phone, otp, settings)) return 'telegram';
  if (await sendGatewayOtp(e164Phone, otp, settings.gatewayToken)) return 'telegram_gateway';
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

