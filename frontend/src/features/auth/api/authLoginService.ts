import { api } from "@/shared/lib/apiClient";
import { saveSession } from "@/lib/session";
import { isPhoneIdentifier, isPhoneSyntheticEmail } from "@/lib/phoneUtils";
import { resolveAuthEmail, verifyOTPService } from "./authOtpService";
import { recordCurrentDeviceLogin } from "@/lib/deviceSessionCache";
import {
  checkDeviceRemembered,
  setDeviceRemembered,
  clearDeviceRemembered,
  recordUserActivity,
} from "../types/authTypes";
import type { AuthUser, BackendLoginResponse, LoginResult } from "../types/authTypes";

/**
 * Backend Login Flow with rate limiting (Supabase resilience fallback removed â€”
 * the Express API is now the only auth authority).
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
  let expiresAt = 0;
  let authUserEmail = "";
  let employeeEmail = "";
  let employeePhone = "";
  let backendTelegramOtpEnabled: boolean | undefined = undefined;
  let responseUser: AuthUser | null = null;

  try {
    const res = await api.post<BackendLoginResponse>("/auth/login", {
      email: resolvedEmail,
      password,
    });
    accessToken = res.accessToken;
    refreshToken = res.refreshToken;
    expiresAt = Number(res.expiresAt ?? 0);
    authUserEmail = res.user?.email || "";
    employeeEmail = res.employee?.email || "";
    employeePhone = res.employee?.phone || "";
    if (typeof res.telegramOtpEnabled === "boolean") {
      backendTelegramOtpEnabled = res.telegramOtpEnabled;
    }
    responseUser = toSessionUser(res.user);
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
    const errMsg = apiErr?.message || "Invalid login credentials";
    throw new Error(isPhone ? "Invalid phone number or password" : errMsg);
  }

  const isTrusted =
    checkDeviceRemembered(resolvedEmail) ||
    checkDeviceRemembered(identifier) ||
    (authUserEmail ? checkDeviceRemembered(authUserEmail) : false) ||
    (employeeEmail ? checkDeviceRemembered(employeeEmail) : false) ||
    (employeePhone ? checkDeviceRemembered(employeePhone) : false);

  const isPhoneUser = isPhone || isPhoneSyntheticEmail(resolvedEmail);
  let skipOtpForPhone = false;

  if (isPhoneUser && backendTelegramOtpEnabled !== undefined) {
    skipOtpForPhone = !backendTelegramOtpEnabled;
  }

  if (isTrusted || skipOtpForPhone) {
    saveSession({ accessToken, refreshToken, expiresAt });
    recordUserActivity();
    if (resolvedEmail) {
      recordCurrentDeviceLogin(resolvedEmail);
    }
    // Keep existing 3-day window from OTP verification intact; do not reset countdown on routine login
    return { otpRequired: false, user: responseUser };
  }

  // Untrusted device and OTP enabled: Send 2FA/OTP code
  await sendOTP(resolvedEmail);
  return { otpRequired: true };
}

/**
 * The signed-in identity from a login payload. Without it the caller learns that
 * tokens were stored but not who they belong to, so the auth context has nothing
 * to put in `user` until something else reloads the session.
 */
function toSessionUser(user: BackendLoginResponse["user"] | undefined): AuthUser | null {
  if (!user?.id) return null;
  return { id: user.id, email: user.email, role: user.role };
}

/**
 * Backend OTP Verification Flow
 */
export async function performVerifyOTP(
  identifier: string,
  otp: string,
  password: string,
  rememberDevice: boolean
): Promise<AuthUser | null> {
  const resolvedEmail = await verifyOTPService(identifier, otp);

  const res = await api.post<BackendLoginResponse>("/auth/login", {
    email: resolvedEmail,
    password,
  });

  saveSession({
    accessToken: res.accessToken,
    refreshToken: res.refreshToken,
    expiresAt: Number(res.expiresAt ?? 0),
  });

  const authUserEmail = res.user?.email || "";
  const employeeEmail = res.employee?.email || "";
  const employeePhone = res.employee?.phone || "";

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

  return toSessionUser(res.user);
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
