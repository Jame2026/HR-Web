import { createClient } from '@supabase/supabase-js';
import { authSessionStorage } from './authStorage';

const supabaseUrl = import.meta.env.VITE_PUBLIC_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_PUBLIC_SUPABASE_ANON_KEY || '';

// Multi-tab safe token refresh and retry handler.
// Instead of aggressively calling signOut() on any 401 (which kills active sessions
// across other tabs and causes concurrent tab crashes), we attempt to sync with
// the latest session or refresh once, then return the response without destroying the session.
let refreshPromise: ReturnType<typeof supabase.auth.refreshSession> | null = null;

export function markSessionAlive() {
  // Kept for backward compatibility
}

// Short-lived deduplication cache for identical GET queries.
// Prevents duplicate HTTP requests caused by React StrictMode remounts, concurrent sibling hooks,
// or layout components requesting the same Supabase endpoints at the same time.
const GET_DEDUPE_WINDOW_MS = 5000;
const getInflightCache = new Map<string, { promise: Promise<Response>; timestamp: number }>();

export function clearSupabaseGetCache() {
  getInflightCache.clear();
}

const executeFetchWithAuthRetry: typeof fetch = async (input, init) => {
  const response = await fetch(input, init);
  if (response.status !== 401) return response;

  try {
    // 1. Check if another tab has already refreshed the session in session/cookie storage
    const { data: currentSessionData } = await supabase.auth.getSession();
    const currentToken = currentSessionData?.session?.access_token;

    // Check previous header token
    const oldHeader = init?.headers ? new Headers(init.headers).get('Authorization') : null;
    const oldToken = oldHeader ? oldHeader.replace(/^Bearer\s+/i, '') : null;

    if (currentToken && currentToken !== oldToken) {
      // Another tab already got a newer token, retry immediately with it
      const headers = new Headers(init?.headers);
      headers.set('Authorization', `Bearer ${currentToken}`);
      return fetch(input, { ...init, headers });
    }

    // 2. If token hasn't changed, attempt a single deduplicated refresh
    if (!refreshPromise) {
      refreshPromise = supabase.auth.refreshSession().finally(() => {
        refreshPromise = null;
      });
    }
    const { data: refreshedData, error: refreshError } = await refreshPromise;

    if (!refreshError && refreshedData?.session?.access_token) {
      const headers = new Headers(init?.headers);
      headers.set('Authorization', `Bearer ${refreshedData.session.access_token}`);
      return fetch(input, { ...init, headers });
    }
  } catch {
    // Network or parse issue — do not log out, just return original 401 response
  }

  return response;
};

const fetchWithAuthRetry: typeof fetch = async (input, init) => {
  const method = (init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();

  // On any mutating call (POST, PUT, PATCH, DELETE), clear GET cache so subsequent reads see latest data
  if (method !== 'GET') {
    clearSupabaseGetCache();
    return executeFetchWithAuthRetry(input, init);
  }

  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const authHeader = init?.headers ? new Headers(init.headers).get('Authorization') : null;
  const cacheKey = `${url}__${authHeader || ''}`;

  const cached = getInflightCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < GET_DEDUPE_WINDOW_MS) {
    const res = await cached.promise;
    return res.clone();
  }

  const promise = executeFetchWithAuthRetry(input, init);
  getInflightCache.set(cacheKey, { promise, timestamp: Date.now() });

  // Automatically prune old entries after the dedupe window
  setTimeout(() => {
    const cur = getInflightCache.get(cacheKey);
    if (cur && cur.promise === promise) {
      getInflightCache.delete(cacheKey);
    }
  }, GET_DEDUPE_WINDOW_MS + 200);

  const res = await promise;
  return res.clone();
};

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: authSessionStorage,
  },
  global: { fetch: fetchWithAuthRetry },
});