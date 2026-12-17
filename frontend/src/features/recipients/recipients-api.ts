import { apiRequest } from '@/lib/api-client';

export interface Recipient {
  id: number;
  name: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  subdistrict: string | null;
  postal_code: string;
  created_at: string;
  updated_at: string;
}

export interface RecipientPayload {
  name: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  subdistrict?: string | null;
  postal_code: string;
}

export interface PaginationMeta {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
}

export function fetchRecipientsRequest(params: {
  search?: string;
  page?: number;
  per_page?: number;
} = {}): Promise<{ data: Recipient[]; meta: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.search && params.search.trim()) query.set('search', params.search.trim());
  if (params.page) query.set('page', String(params.page));
  if (params.per_page) query.set('per_page', String(params.per_page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<{ data: Recipient[]; meta: PaginationMeta }>(`/recipients${suffix}`, {
    method: 'GET',
  });
}

export function createRecipientRequest(
  payload: RecipientPayload,
): Promise<{ message: string; data: Recipient }> {
  return apiRequest<{ message: string; data: Recipient }>('/recipients', {
    method: 'POST',
    body: payload,
  });
}

export function updateRecipientRequest(
  id: number,
  payload: RecipientPayload,
): Promise<{ message: string; data: Recipient }> {
  return apiRequest<{ message: string; data: Recipient }>(`/recipients/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteRecipientRequest(id: number): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/recipients/${id}`, { method: 'DELETE' });
}
