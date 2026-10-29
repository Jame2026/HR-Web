import { getStoredSession, refreshSession } from "@/lib/session";

export async function readFunctionJson(res: Response) {
  const text = await res.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: text };
  }
}

export function getInviteError(result: any) {
  const base = result?.error || result?.message || "Failed to send invite";
  const emailErr = result?.email_error;
  return emailErr ? `${base} — ${emailErr}` : base;
}

/** Returns the current access token, refreshing first when close to expiry. */
export async function getFreshAccessToken(): Promise<string | null> {
  const session = getStoredSession();
  if (!session) return null;
  if (session.expiresAt - Date.now() / 1000 > 60) return session.accessToken;
  const next = await refreshSession();
  return next?.accessToken ?? null;
}

export async function forceRefreshAccessToken(): Promise<string | null> {
  const next = await refreshSession();
  return next?.accessToken ?? null;
}
