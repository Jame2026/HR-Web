import type { ReactNode } from "react";
import type { User } from "@supabase/supabase-js";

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
}

export interface LoginResult {
  otpRequired: boolean;
}

export interface AuthProviderProps {
  children: ReactNode;
}

export interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<LoginResult>;
  sendOTP: (email: string) => Promise<void>;
  verifyOTP: (email: string, otp: string, password: string, rememberDevice: boolean) => Promise<void>;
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
