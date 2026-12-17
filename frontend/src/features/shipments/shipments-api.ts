import { apiRequest } from '@/lib/api-client';
import type { ShipmentStatus } from '@/components/ui/badge';
import type { PaginationMeta } from '@/features/recipients/recipients-api';

export interface AddressSnapshot {
  id?: number | null;
  name: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  subdistrict?: string | null;
  postal_code: string;
}

export interface ServiceSnapshot {
  courier_id: number;
  courier_name: string;
  courier_code: string;
  service_id: number | null;
  service_name: string | null;
  service_code: string | null;
}

export interface ShipmentDimensions {
  length_cm?: number | null;
  width_cm?: number | null;
  height_cm?: number | null;
}

export interface ShipmentItemRecord {
  id: number;
  item_name: string;
  quantity: number;
}

export interface ShipmentEventRecord {
  id: number;
  from_status: ShipmentStatus | null;
  to_status: ShipmentStatus;
  description: string;
  created_at: string;
}

export interface Shipment {
  id: number;
  sender_id: number | null;
  recipient_id: number | null;
  courier_id: number;
  courier_service_id: number | null;
  tracking_number: string | null;
  sender_snapshot: AddressSnapshot;
  recipient_snapshot: AddressSnapshot;
  service_snapshot: ServiceSnapshot;
  weight: number;
  package_type: string;
  dimensions: ShipmentDimensions | null;
  shipping_cost: number | null;
  status: ShipmentStatus;
  issued_at: string | null;
  cancelled_at: string | null;
  cancellation_reason: string | null;
  notes: string | null;
  items?: ShipmentItemRecord[];
  events?: ShipmentEventRecord[];
  created_at: string;
  updated_at: string;
}

export interface ShipmentSummaryData {
  counts: {
    total: number;
    draft: number;
    ready_to_print: number;
    printed: number;
    packed: number;
    shipped: number;
    cancelled: number;
  };
  directory: {
    senders_count: number;
    has_default_sender: boolean;
    recipients_count: number;
    active_couriers_count: number;
  };
  recent_shipments: Shipment[];
}

export interface ShipmentMutationPayload {
  sender_id: number;
  recipient_id?: number | null;
  save_new_recipient?: boolean;
  recipient: {
    name: string;
    phone: string;
    address: string;
    province: string;
    city: string;
    district: string;
    subdistrict?: string | null;
    postal_code: string;
  };
  courier_id: number;
  courier_service_id?: number | null;
  weight: number;
  package_type: string;
  dimensions?: ShipmentDimensions | null;
  shipping_cost?: number | null;
  notes?: string | null;
  items: Array<{ item_name: string; quantity: number }>;
  issue_now?: boolean;
}

export function fetchShipmentSummaryRequest(): Promise<{ data: ShipmentSummaryData }> {
  return apiRequest<{ data: ShipmentSummaryData }>('/shipments/summary', { method: 'GET' });
}

export function fetchShipmentsRequest(params: {
  search?: string;
  status?: string;
  courier_id?: string;
  date_from?: string;
  date_to?: string;
  page?: number;
  per_page?: number;
} = {}): Promise<{ data: Shipment[]; meta: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.search?.trim()) query.set('search', params.search.trim());
  if (params.status) query.set('status', params.status);
  if (params.courier_id) query.set('courier_id', params.courier_id);
  if (params.date_from) query.set('date_from', params.date_from);
  if (params.date_to) query.set('date_to', params.date_to);
  if (params.page) query.set('page', String(params.page));
  if (params.per_page) query.set('per_page', String(params.per_page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<{ data: Shipment[]; meta: PaginationMeta }>(`/shipments${suffix}`, {
    method: 'GET',
  });
}

export function fetchShipmentRequest(id: number): Promise<{ data: Shipment }> {
  return apiRequest<{ data: Shipment }>(`/shipments/${id}`, { method: 'GET' });
}

export function createShipmentRequest(
  payload: ShipmentMutationPayload,
): Promise<{ message: string; data: Shipment }> {
  return apiRequest<{ message: string; data: Shipment }>('/shipments', {
    method: 'POST',
    body: payload,
  });
}

export function updateShipmentRequest(
  id: number,
  payload: ShipmentMutationPayload,
): Promise<{ message: string; data: Shipment }> {
  return apiRequest<{ message: string; data: Shipment }>(`/shipments/${id}`, {
    method: 'PUT',
    body: payload,
  });
}

export function deleteShipmentRequest(id: number): Promise<{ message: string }> {
  return apiRequest<{ message: string }>(`/shipments/${id}`, { method: 'DELETE' });
}

export function issueShipmentRequest(id: number): Promise<{ message: string; data: Shipment }> {
  return apiRequest<{ message: string; data: Shipment }>(`/shipments/${id}/issue`, {
    method: 'POST',
  });
}

export function transitionShipmentStatusRequest(
  id: number,
  status: ShipmentStatus,
  note?: string,
): Promise<{ message: string; data: Shipment }> {
  return apiRequest<{ message: string; data: Shipment }>(`/shipments/${id}/status`, {
    method: 'POST',
    body: { status, note },
  });
}

export function cancelShipmentRequest(
  id: number,
  reason: string,
): Promise<{ message: string; data: Shipment }> {
  return apiRequest<{ message: string; data: Shipment }>(`/shipments/${id}/cancel`, {
    method: 'POST',
    body: { reason },
  });
}
