import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/shared/lib/apiClient";
import { invalidatePermissionsCache } from "./usePermissions";
import { invalidateMyEmployeeCache } from "@/hooks/useMyEmployee";
import { resolveResetPasswordSession } from "./resetPasswordSessionResolver";

export function useResetPassword() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [hasSession, setHasSession] = useState(false);
  const [invitedEmail, setInvitedEmail] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      const result = await resolveResetPasswordSession();
      if (!isMounted) return;
      setHasSession(result.hasSession);
      setInvitedEmail(result.email);
      setChecking(false);
    };

    init();
    const fallbackTimer = setTimeout(() => {
      if (isMounted) setChecking(false);
    }, 10000);

    return () => {
      isMounted = false;
      clearTimeout(fallbackTimer);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (password.length < 6) {
      setError(appUiText("Password must be at least 6 characters long"));
      return;
    }
    if (password !== confirm) {
      setError(appUiText("Passwords do not match"));
      return;
    }
    const token = new URLSearchParams(window.location.search).get("token");
    if (!token) {
      setError(appUiText("This setup link is invalid or has already been used"));
      return;
    }
    setLoading(true);
    try {
      await api.post("/auth/reset-password", { token, newPassword: password });
      invalidatePermissionsCache();
      invalidateMyEmployeeCache();
      navigate("/login", { replace: true });
    } catch (err: any) {
      setError(err.message || appUiText("Failed to update password"));
    } finally {
      setLoading(false);
    }
  };

  return {
    password, setPassword,
    confirm, setConfirm,
    error, loading, checking,
    hasSession, invitedEmail, handleSubmit,
  };
}
