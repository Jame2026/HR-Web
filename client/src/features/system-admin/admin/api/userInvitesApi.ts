import { api } from "@/shared/lib/apiClient";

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
  try {
    const result = await api.post<any>("/auth/admin/invite", {
      email: payload.email,
      displayName: payload.display_name,
      roleId: payload.role_id || null,
      redirectTo: payload.redirectTo || getAppResetPasswordRedirectUrl(),
    });
    return { res: { ok: true, status: 200 } as Response, result };
  } catch (err: any) {
    return {
      res: { ok: false, status: err?.statusCode || 500 } as Response,
      result: { error: err?.message || "Failed to send invite" },
    };
  }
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
  try {
    const result = await api.post<any>("/auth/admin/phone-user", {
      employeeId: payload.employeeId || undefined,
      phone: payload.phone,
      password: payload.password || undefined,
      displayName: payload.displayName,
      roleId: payload.roleId || null,
      sendInvite: payload.sendInvite ?? false,
      redirectTo: payload.redirectTo || getAppResetPasswordRedirectUrl(),
    });
    return { res: { ok: true, status: 200 } as Response, result };
  } catch (err: any) {
    return {
      res: { ok: false, status: err?.statusCode || 500 } as Response,
      result: { error: err?.message || "Failed to create phone user" },
    };
  }
}
