/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { api } from "@/shared/lib/apiClient";
import {
  getStoredSession,
  saveSession,
  clearSession,
  hasSession,
  subscribeSession,
} from "@/lib/session";
import { recordCurrentDeviceLogin } from "@/lib/deviceSessionCache";
import { sendOTPService } from "../api/authOtpService";
import { performLogin, performVerifyOTP, requestPasswordReset } from "../api/authLoginService";
import {
  checkDeviceRemembered,
  clearDeviceRemembered,
  recordUserActivity,
  isSessionExpired30Days,
  clearAllAuthSessionData,
} from "../types/authTypes";
import type {
  AuthContextType,
  AuthProviderProps,
  AuthUser,
  BackendLoginResponse,
  LoginResult,
  UserProfileUpdates,
} from "../types/authTypes";

export type {
  AuthContextType,
  AuthProviderProps,
  AuthUser,
  BackendLoginResponse,
  LoginResult,
  UserProfileUpdates,
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => ({ otpRequired: false }),
  sendOTP: async () => {},
  verifyOTP: async () => null,
  logout: async () => {},
  resetPassword: async () => {},
  updateProfile: async () => {},
  updatePassword: async () => {},
  isDeviceRemembered: () => false,
  forgetDevice: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

interface MeResponse {
  id: string;
  email?: string;
  role?: string;
  created_at?: string | null;
  last_sign_in_at?: string | null;
  user_metadata?: Record<string, any>;
  app_metadata?: Record<string, any>;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isSessionExpired30Days()) {
      clearAllAuthSessionData();
      clearSession();
      setUser(null);
      setLoading(false);
      return;
    }

    let cancelled = false;

    const loadUser = async () => {
      if (!hasSession()) {
        if (!cancelled) {
          setUser(null);
          setLoading(false);
        }
        return;
      }
      try {
        const me = await api.get<MeResponse>("/auth/me");
        if (cancelled) return;
        setUser({
          id: me.id,
          email: me.email,
          role: me.role,
          created_at: me.created_at,
          last_sign_in_at: me.last_sign_in_at,
          user_metadata: me.user_metadata,
          app_metadata: me.app_metadata,
        });
        recordUserActivity();
        if (me.email) {
          recordCurrentDeviceLogin(me.email);
        }
      } catch {
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadUser();

    // Stay in sync when another tab logs in/out or tokens rotate
    const unsubscribe = subscribeSession(() => {
      if (cancelled) return;
      loadUser();
    });

    let lastRecorded = 0;
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastRecorded > 60000) {
        lastRecorded = now;
        recordUserActivity();
      }
    };

    window.addEventListener("pointerdown", handleActivity, { passive: true });
    window.addEventListener("keydown", handleActivity, { passive: true });
    return () => {
      cancelled = true;
      unsubscribe();
      window.removeEventListener("pointerdown", handleActivity);
      window.removeEventListener("keydown", handleActivity);
    };
  }, []);

  const sendOTP = useCallback(async (id: string) => {
    await sendOTPService(id);
  }, []);

  // The session is stored by the login service, but `user` lives here. Until this
  // sets it, every consumer still sees an anonymous caller — and the route guard
  // sends them straight back to /login even though the tokens are valid.
  const login = useCallback(async (identifier: string, password: string): Promise<LoginResult> => {
    const result = await performLogin(identifier, password, sendOTP);
    if (result.user) setUser(result.user);
    return result;
  }, [sendOTP]);

  const verifyOTP = useCallback(async (identifier: string, otp: string, password: string, rememberDevice: boolean) => {
    const signedIn = await performVerifyOTP(identifier, otp, password, rememberDevice);
    if (signedIn) setUser(signedIn);
    return signedIn;
  }, []);

  const logout = useCallback(async () => {
    const session = getStoredSession();
    clearAllAuthSessionData();
    clearSession();
    setUser(null);
    if (session?.refreshToken) {
      await api.post("/auth/logout", { refreshToken: session.refreshToken }).catch(() => {});
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await requestPasswordReset(email);
  }, []);

  const updateProfile = useCallback(async (updates: UserProfileUpdates) => {
    const result = await api.put<{ user_metadata: Record<string, any> }>("/auth/me", { metadata: updates });
    setUser((prev) => (prev ? { ...prev, user_metadata: result.user_metadata ?? prev.user_metadata } : prev));
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    await api.post("/auth/update-password", { currentPassword: "", newPassword });
  }, []);

  return (
    <AuthContext.Provider value={{
      user, loading, login, sendOTP, verifyOTP, logout,
      resetPassword, updateProfile, updatePassword,
      isDeviceRemembered: checkDeviceRemembered,
      forgetDevice: clearDeviceRemembered,
    }}>
      {children}
    </AuthContext.Provider>
  );
}
