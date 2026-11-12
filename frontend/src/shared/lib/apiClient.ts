import type { ApiResponse } from '../types/api.types';
import { getStoredSession, refreshSession } from '@/lib/session';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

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

async function executeRequest<T>(
  endpoint: string,
  options: RequestInit,
  accessToken: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  const url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint}`;

  const response = await fetch(url, { ...options, headers });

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
}

export async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const session = getStoredSession();

  try {
    return await executeRequest<T>(endpoint, options, session?.accessToken ?? null);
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
      return await executeRequest<T>(endpoint, options, refreshed.accessToken);
    } catch (retryError) {
      if (retryError instanceof ApiClientError) throw retryError;
      throw new ApiClientError((retryError as Error).message || 'Network connection failed', 500);
    }
  }
}

export const api = {
  get: <T>(url: string, options?: RequestInit) => request<T>(url, { method: 'GET', ...options }),
  post: <T>(url: string, body?: any, options?: RequestInit) =>
    request<T>(url, { method: 'POST', body: JSON.stringify(body), ...options }),
  put: <T>(url: string, body?: any, options?: RequestInit) =>
    request<T>(url, { method: 'PUT', body: JSON.stringify(body), ...options }),
  patch: <T>(url: string, body?: any, options?: RequestInit) =>
    request<T>(url, { method: 'PATCH', body: JSON.stringify(body), ...options }),
  delete: <T>(url: string, options?: RequestInit) => request<T>(url, { method: 'DELETE', ...options }),
};
