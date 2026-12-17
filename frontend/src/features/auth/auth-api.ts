import { apiRequest } from '@/lib/api-client';
import type {
  AuthMeResponse,
  AuthSessionResponse,
  LoginPayload,
  RegisterPayload,
} from './auth-types';

export function loginRequest(payload: LoginPayload): Promise<AuthSessionResponse> {
  return apiRequest<AuthSessionResponse>('/auth/login', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
}

export function registerRequest(payload: RegisterPayload): Promise<AuthSessionResponse> {
  return apiRequest<AuthSessionResponse>('/auth/register', {
    method: 'POST',
    body: payload,
    skipAuth: true,
  });
}

export function fetchMeRequest(): Promise<AuthMeResponse> {
  return apiRequest<AuthMeResponse>('/auth/me', {
    method: 'GET',
  });
}

export function logoutRequest(): Promise<{ message: string }> {
  return apiRequest<{ message: string }>('/auth/logout', {
    method: 'POST',
    suppressUnauthorizedEvent: true,
  });
}
