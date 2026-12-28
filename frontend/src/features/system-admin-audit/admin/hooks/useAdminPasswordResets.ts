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

  const handlePasswordResetAction = useCallback(async (requestId: string, action: "approve" | "reject") => {
    setActingResetId(requestId);
    try {
      await handlePasswordResetEdgeAction(requestId, action);
      showToast(action === "approve" ? "Reset link sent to user" : "Reset request rejected");
      loadData();
    } catch (error: any) {
      showToast(error.message || "Failed to update password reset request", "err");
    } finally {
      setActingResetId(null);
    }
  }, [showToast, loadData]);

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
