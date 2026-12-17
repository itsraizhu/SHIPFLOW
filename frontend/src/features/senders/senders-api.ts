import { apiRequest } from '@/lib/api-client';

export interface Sender {
  id: number;
  name: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  subdistrict: string | null;
  postal_code: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export interface SenderPayload {
  name: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  subdistrict?: string | null;
  postal_code: string;
  is_default?: boolean;
}

export function fetchSendersRequest(): Promise<{ data: Sender[] }> {
  return apiRequest<{ data: Sender[] }>('/senders', { method: 'GET' });
}

export function createSenderRequest(payload: SenderPayload): Promise<{ message: string; data: Sender }> {
  return apiRequest<{ message: string; data: Sender }>('/senders', {
    method: 'POST',
    body: payload,
  });
}

export function updateSenderRequest(
  id: number,
  payload: SenderPayload,
): Promise<{ message: string; data: Sender }> {
  return apiRequest<{ message: string; data: Sender }>(`/senders/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteSenderRequest(id: number): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/senders/${id}`, { method: 'DELETE' });
}
