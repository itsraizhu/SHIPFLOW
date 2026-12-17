import { apiBlobRequest, apiRequest } from '@/lib/api-client';
import type { Shipment } from '@/features/shipments/shipments-api';
import type { PaginationMeta } from '@/features/recipients/recipients-api';
import type { ShipmentStatus } from '@/components/ui/badge';
import type { PrintMethod, PrintResult } from '@/features/labels/labels-api';
import type { PaperSize } from '@/features/settings/settings-api';
import type { Locale } from '@/features/i18n/translations';

export interface ReportFilters {
  date_from?: string;
  date_to?: string;
  status?: string;
  courier_id?: string;
  search?: string;
  locale?: Locale;
  page?: number;
  per_page?: number;
}

export interface ReportDateRow {
  date: string;
  shipments_count: number;
  issued_count: number;
  total_weight_kg: number;
  recorded_shipping_cost: number;
}

export interface ReportCourierRow {
  courier_id: number;
  courier_name: string;
  courier_code: string;
  shipments_count: number;
  share_percent: number;
  total_weight_kg: number;
  recorded_shipping_cost: number;
}

export interface ReportRecentEvent {
  id: number;
  shipment_id: number;
  tracking_number: string | null;
  recipient_name: string | null;
  from_status: ShipmentStatus | null;
  to_status: ShipmentStatus;
  description: string;
  created_at: string;
}

export interface ReportRecentPrint {
  id: number;
  shipment_id: number;
  tracking_number: string | null;
  recipient_name: string | null;
  copies: number;
  paper_size: PaperSize;
  print_method: PrintMethod;
  result: PrintResult;
  created_at: string;
}

export interface ReportSummaryData {
  totals: {
    total: number;
    issued: number;
    draft: number;
    ready_to_print: number;
    printed: number;
    packed: number;
    shipped: number;
    cancelled: number;
    active_weight_kg: number;
    all_weight_kg: number;
    recorded_shipping_cost: number;
    cost_notice: string;
    print_requests_count: number;
    printed_copies_count: number;
  };
  by_date: ReportDateRow[];
  by_courier: ReportCourierRow[];
  recent_activity: {
    events: ReportRecentEvent[];
    print_logs: ReportRecentPrint[];
  };
}

function buildFilterQuery(filters: ReportFilters = {}): string {
  const query = new URLSearchParams();
  if (filters.date_from) query.set('date_from', filters.date_from);
  if (filters.date_to) query.set('date_to', filters.date_to);
  if (filters.status) query.set('status', filters.status);
  if (filters.courier_id) query.set('courier_id', filters.courier_id);
  if (filters.search?.trim()) query.set('search', filters.search.trim());
  if (filters.locale) query.set('locale', filters.locale);
  if (filters.page) query.set('page', String(filters.page));
  if (filters.per_page) query.set('per_page', String(filters.per_page));
  const raw = query.toString();
  return raw ? `?${raw}` : '';
}

export function fetchReportSummaryRequest(
  filters: ReportFilters = {},
): Promise<{ data: ReportSummaryData }> {
  return apiRequest<{ data: ReportSummaryData }>(`/reports/summary${buildFilterQuery(filters)}`, {
    method: 'GET',
  });
}

export function fetchReportShipmentsRequest(
  filters: ReportFilters = {},
): Promise<{ data: Shipment[]; meta: PaginationMeta }> {
  return apiRequest<{ data: Shipment[]; meta: PaginationMeta }>(
    `/reports/shipments${buildFilterQuery(filters)}`,
    { method: 'GET' },
  );
}

export function downloadReportCsvRequest(
  filters: ReportFilters = {},
): Promise<{ blob: Blob; filename: string | null }> {
  return apiBlobRequest(`/reports/shipments/export/csv${buildFilterQuery(filters)}`, {
    method: 'GET',
  });
}

export function downloadReportPdfRequest(
  filters: ReportFilters = {},
): Promise<{ blob: Blob; filename: string | null }> {
  return apiBlobRequest(`/reports/shipments/export/pdf${buildFilterQuery(filters)}`, {
    method: 'GET',
  });
}
