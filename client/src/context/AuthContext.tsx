/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase, markSessionAlive } from "@/lib/supabase";
import { recordCurrentDeviceLogin } from "@/lib/deviceSessionCache";
import { sendOTPService } from "./authOtpService";
import { performLogin, performVerifyOTP, requestPasswordReset } from "./authLoginService";
import {
  checkDeviceRemembered,
  clearDeviceRemembered,
  recordUserActivity,
  isSessionExpired30Days,
  clearAllAuthSessionData,
} from "./authTypes";
import type {
  AuthContextType,
  AuthProviderProps,
  BackendLoginResponse,
  LoginResult,
  UserProfileUpdates,
} from "./authTypes";

export type {
  AuthContextType,
  AuthProviderProps,
  BackendLoginResponse,
  LoginResult,
  UserProfileUpdates,
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => ({ otpRequired: false }),
  sendOTP: async () => {},
  verifyOTP: async () => {},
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

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isSessionExpired30Days()) {
      clearAllAuthSessionData();
      supabase.auth.signOut().catch(() => {});
      setUser(null);
      setLoading(false);
      return;
    }

    const syncSessionUser = (sessionUser: User | null, token: string | null, email?: string | null) => {
      setUser(sessionUser);
      setLoading(false);
      supabase.realtime.setAuth(token);
      if (sessionUser) {
        markSessionAlive();
        recordUserActivity();
        if (email) {
          recordCurrentDeviceLogin(email);
        }
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session && isSessionExpired30Days()) {
        clearAllAuthSessionData();
        supabase.auth.signOut().catch(() => {});
        setUser(null);
        setLoading(false);
        return;
      }
      syncSessionUser(session?.user ?? null, session?.access_token ?? null, session?.user?.email);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      syncSessionUser(session?.user ?? null, session?.access_token ?? null, session?.user?.email);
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
      subscription.unsubscribe();
      window.removeEventListener("pointerdown", handleActivity);
      window.removeEventListener("keydown", handleActivity);
    };
  }, []);

  const sendOTP = useCallback(async (id: string) => {
    await sendOTPService(id);
  }, []);

  const login = useCallback(async (identifier: string, password: string): Promise<LoginResult> => {
    return performLogin(identifier, password, sendOTP);
  }, [sendOTP]);

  const verifyOTP = useCallback(async (identifier: string, otp: string, password: string, rememberDevice: boolean) => {
    await performVerifyOTP(identifier, otp, password, rememberDevice);
  }, []);

  const logout = useCallback(async () => {
    clearAllAuthSessionData();
    await supabase.auth.signOut().catch(() => {});
    setUser(null);
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    await requestPasswordReset(email);
  }, []);

  const updateProfile = useCallback(async (updates: UserProfileUpdates) => {
    const { data, error } = await supabase.auth.updateUser({ data: updates });
    if (error) throw error;
    if (data.user) setUser(data.user);
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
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
