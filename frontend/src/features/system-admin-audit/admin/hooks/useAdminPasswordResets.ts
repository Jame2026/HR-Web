import { confirmAction } from '@/shared/components/ui/confirmation';
import { uiText as appUiText } from "@/i18n/ui-text";
import { useState, useCallback, useMemo } from "react";
import type { PasswordResetRequest } from "../types";
import { handlePasswordResetEdgeAction } from "../api";
import { api } from "@/shared/lib/apiClient";

interface UseAdminPasswordResetsProps {
  passwordResetRequests: PasswordResetRequest[];
  showToast: (msg: string, type?: "ok" | "err") => void;
  loadData: () => Promise<void>;
}

export function useAdminPasswordResets({
  passwordResetRequests,
  showToast,
  loadData,
}: UseAdminPasswordResetsProps) {
  const [actingResetId, setActingResetId] = useState<string | null>(null);

  /** Phone users have no inbox, so the approving admin passes the link on. */
  const handOverResetLink = useCallback(async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      showToast(appUiText("Reset link copied. Send it to the user."));
    } catch {
      window.prompt(appUiText("Copy this reset link and send it to the user."), link);
    }
  }, [showToast]);

  const handlePasswordResetAction = useCallback(async (requestId: string, action: "approve" | "reject") => {
    setActingResetId(requestId);
    try {
      const result = await handlePasswordResetEdgeAction(requestId, action);
      if (result?.resetLink) await handOverResetLink(result.resetLink);
      else if (action === "approve" && !result?.emailSent) showToast(appUiText("Approved, but the email could not be sent. Try Resend."), "err");
      else showToast(action === "approve" ? "Reset link sent to user" : "Reset request rejected");
      loadData();
    } catch (error: any) {
      showToast(error.message || "Failed to update password reset request", "err");
    } finally {
      setActingResetId(null);
    }
  }, [showToast, loadData, handOverResetLink]);

  const deleteResetRequest = useCallback(async (request: PasswordResetRequest) => {
    const confirmed = await confirmAction({
      message: appUiText("Are you sure you want to delete this request? It will be moved to the Recycle Bin."),
      confirmLabel: "Confirm",
      tone: "danger",
    });
    if (!confirmed) return;
    setActingResetId(request.id);
    try {
      await api.delete(`/auth/admin/password-reset-requests/${request.id}`);
      showToast("Moved to Recycle Bin");
      loadData();
    } catch (error: any) {
      showToast(error.message || "Failed to delete password reset request", "err");
    } finally {
      setActingResetId(null);
    }
  }, [showToast, loadData]);

  const pendingResetCount = useMemo(
    () => passwordResetRequests.filter((r) => r.status === "pending").length,
    [passwordResetRequests]
  );

  return {
    actingResetId,
    pendingResetCount,
    handlePasswordResetAction,
    deleteResetRequest,
  };
}
