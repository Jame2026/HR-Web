import { api } from "@/shared/lib/apiClient";
import { isPhoneIdentifier, isPhoneSyntheticEmail, phoneToSyntheticEmail } from "@/lib/phoneUtils";

export function resolveAuthEmail(identifier: string): string {
  const raw = (identifier || "").trim();
  const isPhone = isPhoneIdentifier(raw) || isPhoneSyntheticEmail(raw);
  return isPhone
    ? (isPhoneSyntheticEmail(raw) ? raw.toLowerCase() : phoneToSyntheticEmail(raw))
    : raw.toLowerCase();
}

export async function sendOTPService(identifier: string): Promise<void> {
  const raw = (identifier || "").trim();
  const isPhone = isPhoneIdentifier(raw) || isPhoneSyntheticEmail(raw);

  try {
    await api.post("/auth/otp/send", { identifier: raw });
  } catch (error: any) {
    const message = error?.message || "Failed to send OTP";
    const errObj: any = new Error(message);

    if (
      error?.details?.error === "telegram_not_connected" ||
      message.includes("Telegram is not connected")
    ) {
      errObj.telegramNotConnected = true;
      errObj.botUrl = error?.details?.bot_url || "https://t.me/HRM_OPS_bot?start=connect";
    }
    if (message.includes("disabled by administrator")) {
      errObj.telegramOtpDisabled = true;
    }
    throw errObj;
  }
}

export async function verifyOTPService(identifier: string, otp: string): Promise<string> {
  const resolvedEmail = resolveAuthEmail(identifier);
  await api.post("/auth/otp/verify", { identifier: (identifier || "").trim(), otp });
  return resolvedEmail;
}
