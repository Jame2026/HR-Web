import { api } from "@/shared/lib/apiClient";
import { getAppResetPasswordRedirectUrl } from "./userInvitesApi";

export async function handlePasswordResetEdgeAction(requestId: string, action: "approve" | "reject") {
  const result = await api.post<any>("/auth/admin/password-reset-requests", {
    requestId,
    action,
    redirectTo: getAppResetPasswordRedirectUrl(),
  });
  return result;
}
