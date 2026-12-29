import type { ApiResponse } from '../types/api.types';
import { getStoredSession, refreshSession } from '@/lib/session';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';
const NGROK_HOST_SUFFIXES = ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.io', '.ngrok.app', '.ngrok.dev'];

export class ApiClientError extends Error {
  statusCode: number;
  details?: any;

  constructor(message: string, statusCode: number = 500, details?: any) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

// Deduplicate identical in-flight GET requests so multiple hooks/components
// on the same page don't fire the same network call twice.
const inFlight = new Map<string, Promise<any>>();

type GetOptions = RequestInit & { inFlightScope?: string };

// A successful write can invalidate reads made through a different endpoint.
let mutationVersion = 0;
export function getMutationVersion() {
  return mutationVersion;
}

async function executeRequest<T>(
  endpoint: string,
  { inFlightScope, ...options }: GetOptions,
  accessToken: string | null,
  allowNoContent = false
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const key = JSON.stringify([inFlightScope, method, endpoint]);
  const isGet = method === 'GET';

  if (isGet && inFlight.has(key)) {
    return inFlight.get(key) as Promise<T>;
  }

  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint}`;
  if (typeof window !== 'undefined' &&
      NGROK_HOST_SUFFIXES.some(suffix => window.location.hostname.endsWith(suffix)) &&
      new URL(url, window.location.href).origin === window.location.origin) {
    headers.set('ngrok-skip-browser-warning', '1');
  }

  const promise = fetch(url, { ...options, headers })
    .then(async (response) => {
      if (response.ok && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) mutationVersion++;
      if (allowNoContent && (response.status === 204 || response.status === 304)) {
        return undefined as T;
      }

      const contentType = response.headers.get('content-type');
      const isJson = contentType && contentType.includes('application/json');
      const data: ApiResponse<T> = isJson ? await response.json() : await response.text();

      if (!response.ok) {
        const errorMsg = (data as any)?.message || `Request failed with status ${response.status}`;
        const error = new ApiClientError(errorMsg, response.status, (data as any)?.details);
        (error as any).status = response.status;
        (error as any).statusCode = response.status;
        throw error;
      }

      return (data as any).data !== undefined ? (data as any).data : (data as any);
    })
    .finally(() => {
      inFlight.delete(key);
    });

  if (isGet) {
    inFlight.set(key, promise);
  }

  return promise;
}

export async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  allowNoContent = false
): Promise<T> {
  const session = getStoredSession();

  try {
    return await executeRequest<T>(endpoint, options, session?.accessToken ?? null, allowNoContent);
  } catch (error) {
    const isUnauthorized =
      error instanceof ApiClientError && (error.statusCode === 401 || (error as any).status === 401);
    const isAuthEndpoint = endpoint.includes('/auth/login') || endpoint.includes('/auth/refresh');

    if (!isUnauthorized || isAuthEndpoint || !session) {
      if (error instanceof ApiClientError) throw error;
      throw new ApiClientError((error as Error).message || 'Network connection failed', 500);
    }

    const refreshed = await refreshSession();
    if (!refreshed) {
      if (error instanceof ApiClientError) throw error;
      throw new ApiClientError((error as Error).message || 'Network connection failed', 500);
    }

    try {
      return await executeRequest<T>(endpoint, options, refreshed.accessToken, allowNoContent);
    } catch (retryError) {
      if (retryError instanceof ApiClientError) throw retryError;
      throw new ApiClientError((retryError as Error).message || 'Network connection failed', 500);
    }
  }
}

export const api = {
  get: <T>(url: string, options?: GetOptions, allowNoContent = false) =>
    request<T>(url, { method: 'GET', ...options }, allowNoContent),
  post: <T>(url: string, body?: any, options?: RequestInit) =>
    request<T>(url, { method: 'POST', body: JSON.stringify(body), ...options }),
  put: <T>(url: string, body?: any, options?: RequestInit) =>
    request<T>(url, { method: 'PUT', body: JSON.stringify(body), ...options }),
  patch: <T>(url: string, body?: any, options?: RequestInit) =>
    request<T>(url, { method: 'PATCH', body: JSON.stringify(body), ...options }),
  delete: <T>(url: string, options?: RequestInit) => request<T>(url, { method: 'DELETE', ...options }),
};
