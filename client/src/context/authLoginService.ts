import { supabase } from "@/lib/supabase";
import { isPhoneIdentifier, isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import { resolveAuthEmail, verifyOTPService } from "./authOtpService";
import { api } from "@/shared/lib/apiClient";
import { recordCurrentDeviceLogin } from "@/lib/deviceSessionCache";
import {
  checkDeviceRemembered,
  setDeviceRemembered,
  clearDeviceRemembered,
  recordUserActivity,
} from "./authTypes";
import type { BackendLoginResponse, LoginResult } from "./authTypes";

/**
 * Backend-First Login Flow with rate limiting & Supabase resilience fallback
 */
export async function performLogin(
  identifier: string,
  password: string,
  sendOTP: (email: string) => Promise<void>
): Promise<LoginResult> {
  const isPhone = isPhoneIdentifier((identifier || "").trim());
  const resolvedEmail = resolveAuthEmail(identifier);

  let accessToken = "";
  let refreshToken = "";
  let authUserEmail = "";
  let employeeEmail = "";
  let employeePhone = "";
  let backendTelegramOtpEnabled: boolean | undefined = undefined;

  try {
    // 1. Call Express Backend first (checks brute-force rate limiter & credentials)
    const res = await api.post<BackendLoginResponse>("/auth/login", {
      email: resolvedEmail,
      password,
    });
    accessToken = res.accessToken;
    refreshToken = res.refreshToken;
    authUserEmail = res.user?.email || "";
    employeeEmail = res.employee?.email || "";
    employeePhone = res.employee?.phone || "";
    if (typeof res.telegramOtpEnabled === "boolean") {
      backendTelegramOtpEnabled = res.telegramOtpEnabled;
    }
  } catch (apiErr: any) {
    if (
      apiErr?.status === 429 ||
      apiErr?.statusCode === 429 ||
      apiErr?.message?.includes("Too many") ||
      apiErr?.message?.includes("wait")
    ) {
      const customErr: any = new Error(
        apiErr.message || "Too many failed login attempts. Please wait before trying again."
      );
      customErr.status = 429;
      customErr.statusCode = 429;
      customErr.retryAfterSeconds = apiErr.retryAfterSeconds || apiErr.details?.retryAfterSeconds;
      customErr.stage = apiErr.stage || apiErr.details?.stage;
      throw customErr;
    }
    if (apiErr?.status === 401 || apiErr?.message?.includes("Invalid") || apiErr?.message?.includes("password")) {
      const errMsg = apiErr?.message || "Invalid login credentials";
      throw new Error(isPhone ? "Invalid phone number or password" : errMsg);
    }
    // Direct Supabase fallback for resilience
    const { data, error } = await supabase.auth.signInWithPassword({
      email: resolvedEmail,
      password,
    });
    if (error || !data.session) {
      throw new Error(isPhone ? "Invalid phone number or password" : error?.message || "Invalid email or password");
    }
    accessToken = data.session.access_token;
    refreshToken = data.session.refresh_token;
    authUserEmail = data.user?.email || "";
  }

  const isTrusted =
    checkDeviceRemembered(resolvedEmail) ||
    checkDeviceRemembered(identifier) ||
    (authUserEmail ? checkDeviceRemembered(authUserEmail) : false) ||
    (employeeEmail ? checkDeviceRemembered(employeeEmail) : false) ||
    (employeePhone ? checkDeviceRemembered(employeePhone) : false);

  const isPhoneUser = isPhone || isPhoneSyntheticEmail(resolvedEmail);
  let skipOtpForPhone = false;

  if (isPhoneUser) {
    if (backendTelegramOtpEnabled !== undefined) {
      skipOtpForPhone = !backendTelegramOtpEnabled;
    } else {
      // Direct Supabase fallback check from system_settings
      const { data: otpSetting } = await supabase
        .from("system_settings")
        .select("value")
        .eq("key", "telegram_otp_enabled")
        .maybeSingle();

      if (otpSetting?.value === "false") {
        skipOtpForPhone = true;
      }
    }
  }

  if (isTrusted || skipOtpForPhone) {
    // Device is trusted OR Phone OTP is disabled: set Supabase session in browser immediately
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: accessToken,
      refresh_token: refreshToken,
    });

    if (sessionError) {
      throw new Error(sessionError.message);
    }

    recordUserActivity();
    if (resolvedEmail) {
      recordCurrentDeviceLogin(resolvedEmail);
    }
    // Keep existing 3-day window from OTP verification intact; do not reset countdown on routine login
    return { otpRequired: false };
  }

  // Untrusted device and OTP enabled: Send 2FA/OTP code
  await sendOTP(resolvedEmail);
  return { otpRequired: true };
}

/**
 * Backend-First OTP Verification Flow
 */
export async function performVerifyOTP(
  identifier: string,
  otp: string,
  password: string,
  rememberDevice: boolean
): Promise<void> {
  const resolvedEmail = await verifyOTPService(identifier, otp);

  let accessToken = "";
  let refreshToken = "";
  let authUserEmail = "";
  let employeeEmail = "";
  let employeePhone = "";

  try {
    // Call Backend to verify and get new session tokens
    const res = await api.post<BackendLoginResponse>("/auth/login", {
      email: resolvedEmail,
      password,
    });
    accessToken = res.accessToken;
    refreshToken = res.refreshToken;
    authUserEmail = res.user?.email || "";
    employeeEmail = res.employee?.email || "";
    employeePhone = res.employee?.phone || "";
  } catch {
    // Fallback directly to Supabase signInWithPassword for resilience
    const { data, error } = await supabase.auth.signInWithPassword({
      email: resolvedEmail,
      password,
    });
    if (error || !data.session) {
      throw new Error(error?.message || "Failed to authenticate session");
    }
    accessToken = data.session.access_token;
    refreshToken = data.session.refresh_token;
    authUserEmail = data.user?.email || "";
  }

  const { error: sessionError } = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });

  if (sessionError) throw new Error(sessionError.message);

  recordUserActivity();
  if (resolvedEmail) {
    recordCurrentDeviceLogin(resolvedEmail);
  }
  if (rememberDevice !== false) {
    setDeviceRemembered(resolvedEmail);
    if (identifier) setDeviceRemembered(identifier);
    if (authUserEmail) setDeviceRemembered(authUserEmail);
    if (employeeEmail) setDeviceRemembered(employeeEmail);
    if (employeePhone) setDeviceRemembered(employeePhone);
  } else {
    clearDeviceRemembered(resolvedEmail);
    if (identifier) clearDeviceRemembered(identifier);
    if (authUserEmail) clearDeviceRemembered(authUserEmail);
    if (employeeEmail) clearDeviceRemembered(employeeEmail);
    if (employeePhone) clearDeviceRemembered(employeePhone);
  }
}

/**
 * Backend-First Password Reset with rate limiter
 */
export async function requestPasswordReset(email: string): Promise<void> {
  try {
    await api.post("/auth/forgot-password", { email });
  } catch (err: any) {
    throw new Error(err?.message || "Failed to request password reset");
  }
}
