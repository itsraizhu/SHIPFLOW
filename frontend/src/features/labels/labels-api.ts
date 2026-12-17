import { apiBlobRequest, apiRequest } from '@/lib/api-client';
import type { PaperSize } from '@/features/settings/settings-api';
import type { PaginationMeta } from '@/features/recipients/recipients-api';
import type { ShipmentStatus } from '@/components/ui/badge';
import { translations, type Locale } from '@/features/i18n/translations';

export type PrintMethod =
  | 'browser_print_dialog'
  | 'pdf_download'
  | 'bulk_pdf_download'
  | 'bulk_browser_print';

export type PrintResult = 'print_dialog_requested' | 'pdf_downloaded' | 'user_confirmed_printed';

export interface LabelPreviewData {
  shipment_id: number;
  tracking_number: string;
  paper_size: PaperSize;
  notice: string;
  qr_payload: string;
  barcode_png_data_uri: string;
  qr_png_data_uri: string;
  label_data: {
    courier_name: string;
    courier_code: string;
    service_name: string;
    service_code: string | null;
    issue_date: string;
    weight_label: string;
    package_type: string;
    dimensions_label: string | null;
    sender: {
      name: string;
      phone: string;
      address: string;
      region_line: string;
      postal_code: string;
    };
    recipient: {
      name: string;
      phone: string;
      address: string;
      region_line: string;
      province: string;
      postal_code: string;
    };
    items_summary: string[];
    remaining_items_count: number;
    notes: string | null;
  };
  html_preview: string;
}

export interface PrintLogRecord {
  id: number;
  shipment_id: number;
  tracking_number: string | null;
  recipient_name: string | null;
  shipment_status: ShipmentStatus | null;
  copies: number;
  paper_size: PaperSize;
  print_method: PrintMethod;
  result: PrintResult;
  created_at: string;
}

export function fetchShipmentLabelPreviewRequest(
  shipmentId: number,
  paperSize: PaperSize,
  copies = 1,
  locale: Locale = 'en',
): Promise<{ data: LabelPreviewData }> {
  const params = new URLSearchParams({
    paper_size: paperSize,
    copies: String(copies),
    locale,
  });
  return apiRequest<{ data: LabelPreviewData }>(
    `/shipments/${shipmentId}/label?${params.toString()}`,
    { method: 'GET' },
  );
}

export function downloadShipmentLabelPdfRequest(
  shipmentId: number,
  paperSize: PaperSize,
  copies = 1,
  locale: Locale = 'en',
  logAction: 'none' | 'pdf_download' = 'none',
): Promise<{ blob: Blob; filename: string | null }> {
  const params = new URLSearchParams({
    paper_size: paperSize,
    copies: String(copies),
    disposition: 'attachment',
    locale,
    log_action: logAction,
  });
  return apiBlobRequest(`/shipments/${shipmentId}/label/pdf?${params.toString()}`, {
    method: 'GET',
  });
}

export function downloadBulkShipmentLabelPdfRequest(payload: {
  shipment_ids: number[];
  paper_size: PaperSize;
  copies?: number;
  log_action?: 'none' | 'bulk_pdf_download' | 'bulk_browser_print';
  locale?: Locale;
}): Promise<{ blob: Blob; filename: string | null }> {
  return apiBlobRequest('/shipments/bulk-label', {
    method: 'POST',
    body: payload,
  });
}

export function fetchPrintLogsRequest(params: {
  shipment_id?: number;
  paper_size?: string;
  print_method?: string;
  page?: number;
  per_page?: number;
} = {}): Promise<{ data: PrintLogRecord[]; meta: PaginationMeta }> {
  const query = new URLSearchParams();
  if (params.shipment_id) query.set('shipment_id', String(params.shipment_id));
  if (params.paper_size) query.set('paper_size', params.paper_size);
  if (params.print_method) query.set('print_method', params.print_method);
  if (params.page) query.set('page', String(params.page));
  if (params.per_page) query.set('per_page', String(params.per_page));
  const suffix = query.toString() ? `?${query.toString()}` : '';
  return apiRequest<{ data: PrintLogRecord[]; meta: PaginationMeta }>(`/print-logs${suffix}`, {
    method: 'GET',
  });
}

export function createPrintLogRequest(payload: {
  shipment_id: number;
  copies: number;
  paper_size: PaperSize;
  print_method: PrintMethod;
  result: PrintResult;
}): Promise<{ message: string; data: PrintLogRecord }> {
  return apiRequest<{ message: string; data: PrintLogRecord }>('/print-logs', {
    method: 'POST',
    body: payload,
  });
}

export function triggerBlobDownload(blob: Blob, fallbackFilename: string): void {
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fallbackFilename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
}

export function openHtmlPrintFrame(htmlDocument: string): void {
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  };

  iframe.onload = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      cleanup();
    }
  };

  document.body.appendChild(iframe);
  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (doc) {
    doc.open();
    doc.write(htmlDocument);
    doc.close();
  } else {
    cleanup();
  }
}

export function formatPrintMethod(method: PrintMethod, locale: Locale = 'en'): string {
  return translations[locale].printMethods[method] ?? method;
}

export function formatPrintResult(
  result: PrintResult,
  locale: Locale = 'en',
): {
  label: string;
  tone: 'neutral' | 'teal' | 'success' | 'warning';
} {
  const label = translations[locale].printResults[result] ?? result;
  switch (result) {
    case 'print_dialog_requested':
      return { label, tone: 'warning' };
    case 'pdf_downloaded':
      return { label, tone: 'teal' };
    case 'user_confirmed_printed':
      return { label, tone: 'success' };
    default:
      return { label, tone: 'neutral' };
  }
}
