import { ApiError, apiRequest } from '@/lib/api-client';
import type { Locale } from '@/features/i18n/translations';

export type PaperSize = '100x150mm' | 'A4';
export type UserThemePreference = 'light' | 'dark' | 'system';
export type UserLocalePreference = Locale;

export interface UserSettings {
  default_paper_size: PaperSize;
  theme: UserThemePreference;
  locale?: UserLocalePreference;
}

export interface SettingsResponse {
  message?: string;
  data: {
    settings: UserSettings;
  };
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
}

export function fetchSettingsRequest(): Promise<SettingsResponse> {
  return apiRequest<SettingsResponse>('/settings', { method: 'GET' });
}

export function updateSettingsRequest(payload: Partial<UserSettings>): Promise<SettingsResponse> {
  return apiRequest<SettingsResponse>('/settings', {
    method: 'PUT',
    body: payload,
  });
}

export function fetchHealthRequest(): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/health', {
    method: 'GET',
    skipAuth: true,
  });
}

export async function probeApiHealthRequest(baseUrl: string): Promise<HealthResponse> {
  const normalized = baseUrl.trim().replace(/\/+$/, '');
  let response: Response;
  try {
    response = await fetch(`${normalized}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    throw new ApiError(0, 'Unable to reach the specified API endpoint.');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || payload.status !== 'ok') {
    throw new ApiError(response.status, `Health check failed (${response.status}).`);
  }
  return payload as HealthResponse;
}
