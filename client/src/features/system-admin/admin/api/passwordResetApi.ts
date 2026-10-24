import { readFunctionJson, getFreshAccessToken } from "../tokenUtils";
import { getAppResetPasswordRedirectUrl } from "./userInvitesApi";

export async function handlePasswordResetEdgeAction(requestId: string, action: "approve" | "reject") {
  const accessToken = await getFreshAccessToken();
  if (!accessToken) throw new Error("Not authenticated");
  const res = await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/approve-password-reset`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      apikey: import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      request_id: requestId,
      action,
      redirect_to: getAppResetPasswordRedirectUrl(),
    }),
  });
  const result = await readFunctionJson(res);
  if (!res.ok || result.error) {
    throw new Error(
      [result.error, result.detail].filter(Boolean).join(" — ") ||
        "Failed to update password reset request"
    );
  }
  return result;
}
