import { apiRequest } from '@/lib/api-client';

export interface CourierServiceItem {
  id: number;
  courier_id: number;
  name: string;
  code: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Courier {
  id: number;
  name: string;
  code: string;
  is_active: boolean;
  services: CourierServiceItem[];
  created_at: string;
  updated_at: string;
}

export interface CourierPayload {
  name: string;
  code: string;
  is_active?: boolean;
}

export interface CourierServicePayload {
  name: string;
  code: string;
  is_active?: boolean;
}

export function fetchCouriersRequest(activeOnly = false): Promise<{ data: Courier[] }> {
  const suffix = activeOnly ? '?active_only=1' : '';
  return apiRequest<{ data: Courier[] }>(`/couriers${suffix}`, { method: 'GET' });
}

export function createCourierRequest(
  payload: CourierPayload,
): Promise<{ message: string; data: Courier }> {
  return apiRequest<{ message: string; data: Courier }>('/couriers', {
    method: 'POST',
    body: payload,
  });
}

export function updateCourierRequest(
  id: number,
  payload: CourierPayload,
): Promise<{ message: string; data: Courier }> {
  return apiRequest<{ message: string; data: Courier }>(`/couriers/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteCourierRequest(id: number): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/couriers/${id}`, { method: 'DELETE' });
}

export function createCourierServiceRequest(
  courierId: number,
  payload: CourierServicePayload,
): Promise<{ message: string; data: CourierServiceItem }> {
  return apiRequest<{ message: string; data: CourierServiceItem }>(
    `/couriers/${courierId}/services`,
    {
      method: 'POST',
      body: payload,
    },
  );
}

export function updateCourierServiceRequest(
  courierId: number,
  serviceId: number,
  payload: CourierServicePayload,
): Promise<{ message: string; data: CourierServiceItem }> {
  return apiRequest<{ message: string; data: CourierServiceItem }>(
    `/couriers/${courierId}/services/${serviceId}`,
    {
      method: 'PUT',
      body: payload,
    },
  );
}

export function deleteCourierServiceRequest(
  courierId: number,
  serviceId: number,
): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/couriers/${courierId}/services/${serviceId}`, {
    method: 'DELETE',
  });
}
