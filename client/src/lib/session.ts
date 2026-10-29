/**
 * Local session store for the Express-owned auth stack.
 * Replaces the supabase-js session container: the API issues access/refresh
 * tokens at /auth/login and /auth/refresh, and this module persists them,
 * refreshes them, and notifies subscribers (AuthContext) on change.
 */

const ACCESS_TOKEN_KEY = "access_token";
const REFRESH_TOKEN_KEY = "refresh_token";
const TOKEN_EXPIRES_KEY = "token_expires_at";
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  /** Unix seconds */
  expiresAt: number;
}

type Listener = () => void;
const listeners = new Set<Listener>();

export function getStoredSession(): StoredSession | null {
  try {
    const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
    const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
    const expiresAt = Number(localStorage.getItem(TOKEN_EXPIRES_KEY) || 0);
    if (!accessToken || !refreshToken) return null;
    return { accessToken, refreshToken, expiresAt };
  } catch {
    return null;
  }
}

export function saveSession(tokens: { accessToken: string; refreshToken: string; expiresAt: number }) {
  try {
    localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    localStorage.setItem(TOKEN_EXPIRES_KEY, String(tokens.expiresAt));
  } catch {
    // storage unavailable (private mode etc.) — keep in-memory only
  }
  emitChange();
}

export function clearSession() {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(TOKEN_EXPIRES_KEY);
  } catch {
    // ignore
  }
  emitChange();
}

export function hasSession(): boolean {
  return getStoredSession() !== null;
}

export function subscribeSession(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emitChange() {
  listeners.forEach((listener) => listener());
}

// ---------------------------------------------------------------------------
// Refresh orchestration (single-flight across concurrent callers)
// ---------------------------------------------------------------------------

let refreshPromise: Promise<StoredSession | null> | null = null;

export async function refreshSession(): Promise<StoredSession | null> {
  const session = getStoredSession();
  if (!session?.refreshToken) return null;

  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: session.refreshToken }),
        });
        if (!response.ok) return null;
        const data = await response.json();
        const payload = data?.data ?? data;
        if (!payload?.accessToken || !payload?.refreshToken) return null;
        const next: StoredSession = {
          accessToken: payload.accessToken,
          refreshToken: payload.refreshToken,
          expiresAt: Number(payload.expiresAt),
        };
        saveSession(next);
        return next;
      } catch {
        return null;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}
