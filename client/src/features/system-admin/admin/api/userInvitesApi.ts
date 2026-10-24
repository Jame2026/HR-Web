import { readFunctionJson, getFreshAccessToken } from "../tokenUtils";

export function getAppResetPasswordRedirectUrl(): string {
  const prodUrl = (import.meta.env.VITE_APP_URL || "https://hrsystem.opssolution.tech").replace(/\/$/, "");
  if (typeof window !== "undefined" && window.location?.origin) {
    const isLocal =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1";
    // When running on localhost, prefer public VITE_APP_URL so external invitees
    // receive a clickable public internet link instead of an unclickable localhost link.
    if (isLocal && prodUrl && !prodUrl.includes("localhost") && !prodUrl.includes("127.0.0.1")) {
      return `${prodUrl}/reset-password`;
    }
    return `${window.location.origin}/reset-password`;
  }
  return `${prodUrl || "https://hrsystem.opssolution.tech"}/reset-password`;
}

export async function sendUserInvite(payload: {
  email: string;
  display_name: string | null;
  role_id: string | null;
  redirectTo?: string;
}) {
  const accessToken = await getFreshAccessToken();
  const res = await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/invite-user`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      apikey: import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      email: payload.email,
      display_name: payload.display_name,
      role_id: payload.role_id || null,
      redirect_to: payload.redirectTo || getAppResetPasswordRedirectUrl(),
    }),
  });
  return { res, result: await readFunctionJson(res) };
}

export async function createPhoneUserAccount(payload: {
  employeeId?: string;
  phone: string;
  password?: string;
  displayName: string;
  roleId?: string | number | null;
  sendInvite?: boolean;
  redirectTo?: string;
}) {
  const accessToken = await getFreshAccessToken();
  const res = await fetch(`${import.meta.env.VITE_PUBLIC_SUPABASE_URL}/functions/v1/create-phone-user`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
      apikey: import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY,
    },
    body: JSON.stringify({
      employee_id: payload.employeeId || null,
      phone: payload.phone,
      password: payload.password || null,
      display_name: payload.displayName,
      role_id: payload.roleId || null,
      send_invite: payload.sendInvite ?? false,
      redirect_to: payload.redirectTo || getAppResetPasswordRedirectUrl(),
    }),
  });
  return { res, result: await readFunctionJson(res) };
}
