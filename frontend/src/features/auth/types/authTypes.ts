import type { ReactNode } from "react";

/**
 * App user shape returned by the Express auth stack. Mirrors the subset of the
 * API user object consumed by the UI (id, email, metadata).
 */
export interface AuthUser {
  id: string;
  email?: string;
  role?: string;
  created_at?: string | null;
  last_sign_in_at?: string | null;
  user_metadata?: Record<string, any>;
  app_metadata?: Record<string, any>;
}

export interface BackendLoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt?: number;
  telegramOtpEnabled?: boolean;
  user: {
    id: string;
    email: string;
    role: string;
  };
  employee: any;
}

export interface UserProfileUpdates {
  display_name?: string;
  avatar_url?: string;
  [key: string]: unknown;
}

export interface LoginResult {
  otpRequired: boolean;
  /** The signed-in identity, present once tokens have been stored. */
  user?: AuthUser | null;
}

export interface AuthProviderProps {
  children: ReactNode;
}

export interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  sendOTP: (email: string) => Promise<void>;
  verifyOTP: (email: string, otp: string, password: string, rememberDevice: boolean) => Promise<AuthUser | null>;
  logout: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (updates: UserProfileUpdates) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  isDeviceRemembered: (email: string) => boolean;
  forgetDevice: (email: string) => void;
}

export {
  checkDeviceRemembered,
  setDeviceRemembered,
  clearDeviceRemembered,
  recordUserActivity,
  isSessionExpired30Days,
  clearUserActivity,
  clearAllAuthSessionData,
  authSessionStorage,
  getCookie,
  setCookie,
  deleteCookie,
} from "@/lib/authStorage";
