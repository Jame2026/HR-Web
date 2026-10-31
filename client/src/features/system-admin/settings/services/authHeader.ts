import { getStoredSession, refreshSession } from "@/lib/session";

/** Bearer header for the raw fetch() calls to /api/settings/*, refreshing a token that is about to expire. */
export async function settingsAuthHeader(): Promise<Record<string, string>> {
  let session = getStoredSession();
  if (session && session.expiresAt && session.expiresAt - 30 < Date.now() / 1000) {
    session = (await refreshSession()) ?? session;
  }
  return session?.accessToken ? { Authorization: `Bearer ${session.accessToken}` } : {};
}
