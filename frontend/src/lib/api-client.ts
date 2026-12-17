import { getStoredLocale, translations } from '@/features/i18n/translations';

const DEFAULT_API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1'
).replace(/\/+$/, '');

export const AUTH_TOKEN_STORAGE_KEY = 'shipflow_auth_token';
export const API_BASE_URL_STORAGE_KEY = 'shipflow_api_base_url';

export function getDefaultApiBaseUrl(): string {
  return DEFAULT_API_BASE_URL;
}

export function getApiBaseUrl(): string {
  try {
    const custom = window.localStorage.getItem(API_BASE_URL_STORAGE_KEY);
    if (custom && custom.trim()) {
      return custom.trim().replace(/\/+$/, '');
    }
  } catch {
    // Fallback to environment default.
  }
  return DEFAULT_API_BASE_URL;
}

export function setCustomApiBaseUrl(url: string | null): void {
  try {
    if (url && url.trim()) {
      window.localStorage.setItem(API_BASE_URL_STORAGE_KEY, url.trim().replace(/\/+$/, ''));
    } else {
      window.localStorage.removeItem(API_BASE_URL_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
}

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string[]>;

  constructor(status: number, message: string, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

export function getStoredToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage write errors in restricted browsing contexts.
  }
}

interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuth?: boolean;
  suppressUnauthorizedEvent?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipAuth = false, suppressUnauthorizedEvent = false, headers, ...rest } = options;

  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept', 'application/json');

  if (body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const token = getStoredToken();
    if (token) {
      requestHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let response: Response;

  try {
    response = await fetch(`${getApiBaseUrl()}${normalizedPath}`, {
      ...rest,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, translations[getStoredLocale()].common.apiUnreachable);
  }

  const contentType = response.headers.get('content-type') || '';
  const payload = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && !suppressUnauthorizedEvent) {
      setStoredToken(null);
      unauthorizedListeners.forEach((listener) => listener());
    }

    const message =
      (payload && typeof payload.message === 'string' && payload.message) ||
      `Request failed with status ${response.status}.`;
    const fieldErrors =
      payload && typeof payload.errors === 'object' && payload.errors !== null
        ? (payload.errors as Record<string, string[]>)
        : {};

    throw new ApiError(response.status, message, fieldErrors);
  }

  return payload as T;
}

function parseFilename(contentDisposition: string | null): string | null {
  if (!contentDisposition) return null;
  const match = /filename="?([^";]+)"?/i.exec(contentDisposition);
  return match?.[1] ?? null;
}

export async function apiBlobRequest(
  path: string,
  options: RequestOptions = {},
): Promise<{ blob: Blob; filename: string | null }> {
  const { body, skipAuth = false, suppressUnauthorizedEvent = false, headers, ...rest } = options;

  const requestHeaders = new Headers(headers);
  requestHeaders.set('Accept', 'text/csv, application/pdf, application/json');

  if (body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const token = getStoredToken();
    if (token) {
      requestHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  let response: Response;

  try {
    response = await fetch(`${getApiBaseUrl()}${normalizedPath}`, {
      ...rest,
      headers: requestHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, translations[getStoredLocale()].common.apiUnreachable);
  }

  if (!response.ok) {
    if (response.status === 401 && !skipAuth && !suppressUnauthorizedEvent) {
      setStoredToken(null);
      unauthorizedListeners.forEach((listener) => listener());
    }

    const contentType = response.headers.get('content-type') || '';
    const payload = contentType.includes('application/json') ? await response.json() : null;
    const message =
      (payload && typeof payload.message === 'string' && payload.message) ||
      `Request failed with status ${response.status}.`;
    const fieldErrors =
      payload && typeof payload.errors === 'object' && payload.errors !== null
        ? (payload.errors as Record<string, string[]>)
        : {};

    throw new ApiError(response.status, message, fieldErrors);
  }

  const blob = await response.blob();
  return {
    blob,
    filename: parseFilename(response.headers.get('content-disposition')),
  };
}
