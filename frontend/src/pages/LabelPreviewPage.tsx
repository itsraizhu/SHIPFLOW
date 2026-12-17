import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchShipmentRequest, transitionShipmentStatusRequest } from '@/features/shipments/shipments-api';
import { fetchSettingsRequest, type PaperSize } from '@/features/settings/settings-api';
import {
  createPrintLogRequest,
  downloadShipmentLabelPdfRequest,
  fetchPrintLogsRequest,
  fetchShipmentLabelPreviewRequest,
  formatPrintMethod,
  formatPrintResult,
  openHtmlPrintFrame,
  triggerBlobDownload,
} from '@/features/labels/labels-api';
import { useI18n } from '@/features/i18n/I18nContext';
import { formatLocaleDateTime } from '@/features/i18n/translations';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, ShipmentStatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/data-state';
import { ApiError } from '@/lib/api-client';

export function LabelPreviewPage() {
  const { id } = useParams();
  const shipmentId = Number(id);
  const queryClient = useQueryClient();
  const { locale, t } = useI18n();

  const [paperSize, setPaperSize] = useState<PaperSize>('100x150mm');
  const [paperInitialized, setPaperInitialized] = useState(false);
  const [copies, setCopies] = useState(1);
  const [printDialogNotice, setPrintDialogNotice] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await fetchSettingsRequest()).data.settings,
  });

  useEffect(() => {
    if (!paperInitialized && settingsQuery.data?.default_paper_size) {
      setPaperSize(settingsQuery.data.default_paper_size);
      setPaperInitialized(true);
    }
  }, [paperInitialized, settingsQuery.data]);

  const shipmentQuery = useQuery({
    queryKey: ['shipments', shipmentId],
    queryFn: async () => (await fetchShipmentRequest(shipmentId)).data,
    enabled: Number.isFinite(shipmentId) && shipmentId > 0,
  });

  const labelQuery = useQuery({
    queryKey: ['shipments', shipmentId, 'label', paperSize, copies, locale],
    queryFn: async () =>
      (await fetchShipmentLabelPreviewRequest(shipmentId, paperSize, copies, locale)).data,
    enabled: Number.isFinite(shipmentId) && shipmentId > 0,
  });

  const logsQuery = useQuery({
    queryKey: ['print-logs', { shipment_id: shipmentId }],
    queryFn: () => fetchPrintLogsRequest({ shipment_id: shipmentId, per_page: 10 }),
    enabled: Number.isFinite(shipmentId) && shipmentId > 0,
  });

  const refreshLogs = () => {
    void queryClient.invalidateQueries({ queryKey: ['print-logs'] });
    void queryClient.invalidateQueries({ queryKey: ['shipments', shipmentId] });
    void queryClient.invalidateQueries({ queryKey: ['shipments'] });
  };

  const downloadPdfMutation = useMutation({
    mutationFn: async () => {
      const { blob, filename } = await downloadShipmentLabelPdfRequest(
        shipmentId,
        paperSize,
        copies,
        locale,
        'pdf_download',
      );
      const fallback = `SHIPFLOW-${labelQuery.data?.tracking_number ?? shipmentId}-${paperSize}.pdf`;
      triggerBlobDownload(blob, filename ?? fallback);
    },
    onSuccess: () => {
      refreshLogs();
      setFeedback({
        tone: 'success',
        message:
          locale === 'id'
            ? `Berhasil mengunduh PDF ${paperSize} (${copies} ${t.common.copyPlural}) dan mencatat riwayat cetak.`
            : `Downloaded ${paperSize} PDF (${copies} ${copies === 1 ? t.common.copySingular : t.common.copyPlural}) and logged the request.`,
      });
    },
    onError: (error) => {
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.labelPreview.downloadErrorFallback,
      });
    },
  });

  const browserPrintMutation = useMutation({
    mutationFn: async () => {
      if (!labelQuery.data?.html_preview) {
        throw new Error(t.labelPreview.previewNotReady);
      }
      openHtmlPrintFrame(labelQuery.data.html_preview);
      await createPrintLogRequest({
        shipment_id: shipmentId,
        copies,
        paper_size: paperSize,
        print_method: 'browser_print_dialog',
        result: 'print_dialog_requested',
      });
    },
    onSuccess: () => {
      refreshLogs();
      setPrintDialogNotice(true);
      setFeedback(null);
    },
    onError: (error) => {
      setFeedback({
        tone: 'error',
        message:
          error instanceof ApiError ? error.message : t.labelPreview.browserPrintErrorFallback,
      });
    },
  });

  const confirmPrintedMutation = useMutation({
    mutationFn: async () => {
      await createPrintLogRequest({
        shipment_id: shipmentId,
        copies,
        paper_size: paperSize,
        print_method: 'browser_print_dialog',
        result: 'user_confirmed_printed',
      });
      if (shipmentQuery.data?.status === 'ready_to_print') {
        await transitionShipmentStatusRequest(
          shipmentId,
          'printed',
          locale === 'id'
            ? 'Operator mengonfirmasi hasil cetak fisik label pengiriman.'
            : 'Operator confirmed physical shipping label output.',
        );
      }
    },
    onSuccess: () => {
      refreshLogs();
      setPrintDialogNotice(false);
      setFeedback({
        tone: 'success',
        message: t.labelPreview.confirmedFeedback,
      });
    },
    onError: (error) => {
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.labelPreview.confirmErrorFallback,
      });
    },
  });

  if (labelQuery.isPending) {
    return (
      <LoadingState
        title={t.labelPreview.loadingTitle}
        description={t.labelPreview.loadingDesc}
      />
    );
  }

  if (labelQuery.isError || !labelQuery.data) {
    return (
      <div className="space-y-4">
        <ErrorState
          title={t.labelPreview.errorTitle}
          description={
            labelQuery.error instanceof ApiError
              ? labelQuery.error.message
              : t.labelPreview.errorFallback
          }
          onRetry={() => void labelQuery.refetch()}
        />
        <Link
          to={`/shipments/${shipmentId}`}
          className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)]"
        >
          {t.labelPreview.backToDetail}
        </Link>
      </div>
    );
  }

  const preview = labelQuery.data;
  const label = preview.label_data;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t.labelPreview.titlePrefix} ${preview.tracking_number}`}
        description={t.labelPreview.description}
        meta={
          shipmentQuery.data ? <ShipmentStatusBadge status={shipmentQuery.data.status} /> : null
        }
        actions={
          <Link
            to={`/shipments/${shipmentId}`}
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            {t.labelPreview.backToShipment}
          </Link>
        }
      />

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={
            feedback.tone === 'success'
              ? t.labelPreview.logUpdatedTitle
              : t.labelPreview.printErrorTitle
          }
        >
          {feedback.message}
        </Alert>
      ) : null}

      {printDialogNotice ? (
        <Alert tone="warning" title={t.labelPreview.browserPrintTitle}>
          <div className="space-y-2.5">
            <p>{t.labelPreview.browserPrintBody}</p>
            <div>
              <Button
                size="sm"
                onClick={() => confirmPrintedMutation.mutate()}
                isLoading={confirmPrintedMutation.isPending}
              >
                {t.labelPreview.confirmPhysicalPrint}
              </Button>
            </div>
          </div>
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>{t.labelPreview.controlsTitle}</CardTitle>
              <CardDescription>{t.labelPreview.controlsDesc}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="label-paper-size">{t.labelPreview.paperFormatLabel}</Label>
                <Select
                  id="label-paper-size"
                  value={paperSize}
                  onChange={(event) => setPaperSize(event.target.value as PaperSize)}
                >
                  <option value="100x150mm">{t.labelPreview.paperThermalOption}</option>
                  <option value="A4">{t.labelPreview.paperA4Option}</option>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="label-copies">{t.labelPreview.copiesLabel}</Label>
                <Input
                  id="label-copies"
                  type="number"
                  min={1}
                  max={20}
                  value={copies}
                  onChange={(event) => {
                    const next = Math.max(1, Math.min(20, Number(event.target.value) || 1));
                    setCopies(next);
                  }}
                />
              </div>

              <div className="flex flex-col gap-2.5 pt-1">
                <Button
                  onClick={() => downloadPdfMutation.mutate()}
                  isLoading={downloadPdfMutation.isPending}
                >
                  {downloadPdfMutation.isPending
                    ? t.labelPreview.generatingPdf
                    : t.labelPreview.downloadPdf}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => browserPrintMutation.mutate()}
                  isLoading={browserPrintMutation.isPending}
                >
                  {t.labelPreview.openBrowserPrint}
                </Button>
              </div>

              <div className="space-y-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                <p className="font-semibold text-[var(--text-primary)]">
                  {t.labelPreview.physicalGuideTitle}
                </p>
                <p>{t.labelPreview.physicalGuide1}</p>
                <p>{t.labelPreview.physicalGuide2}</p>
                <p>{t.labelPreview.physicalGuide3}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.labelPreview.historyTitle}</CardTitle>
              <CardDescription>{t.labelPreview.historyDesc}</CardDescription>
            </CardHeader>
            <CardContent>
              {logsQuery.isPending ? (
                <p className="text-sm text-[var(--text-secondary)]">{t.labelPreview.loadingHistory}</p>
              ) : (logsQuery.data?.data.length ?? 0) === 0 ? (
                <EmptyState
                  title={t.labelPreview.noHistoryTitle}
                  description={t.labelPreview.noHistoryDesc}
                />
              ) : (
                <ul className="space-y-2.5">
                  {(logsQuery.data?.data ?? []).map((log) => {
                    const outcome = formatPrintResult(log.result, locale);
                    return (
                      <li
                        key={log.id}
                        className="rounded-md border border-[var(--border-subtle)] px-3 py-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Badge tone={outcome.tone}>{outcome.label}</Badge>
                          <span className="font-mono text-[var(--text-secondary)]">
                            {formatLocaleDateTime(log.created_at, locale)}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[var(--text-secondary)]">
                          {formatPrintMethod(log.print_method, locale)} | {log.paper_size} |{' '}
                          {log.copies}{' '}
                          {log.copies === 1 ? t.common.copySingular : t.common.copyPlural}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 sm:p-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
              <span className="font-semibold text-[var(--text-primary)]">
                {paperSize === 'A4'
                  ? t.labelPreview.a4PreviewTitle
                  : t.labelPreview.thermalPreviewTitle}
              </span>
              <span className="font-mono">CODE 128 + QR</span>
            </div>

            <div
              className={
                paperSize === 'A4'
                  ? 'mx-auto max-w-[520px] rounded border border-neutral-400 bg-white p-5 text-black'
                  : 'mx-auto max-w-[400px]'
              }
            >
              {paperSize === 'A4' ? (
                <p className="mb-3 border-b border-neutral-300 pb-2 text-[11px] text-neutral-700">
                  {t.labelPreview.a4SheetNote}
                </p>
              ) : null}

              <div
                className={
                  paperSize === 'A4'
                    ? 'mx-auto max-w-[380px] border border-dashed border-neutral-500 p-2'
                    : ''
                }
              >
                <article
                  aria-label={`Shipping label preview for ${preview.tracking_number}`}
                  className="border-2 border-black bg-white text-black"
                >
                  <div className="flex items-start justify-between gap-2 border-b border-black p-3">
                    <div>
                      <p className="text-lg font-bold leading-none tracking-tight">SHIPFLOW</p>
                      <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-neutral-800">
                        {t.labelPreview.card.brandSub}
                      </p>
                    </div>
                    <div className="border border-black bg-black px-2 py-1 text-center text-white">
                      <p className="text-[10px] font-bold tracking-wide">
                        {t.labelPreview.card.noticeMain}
                      </p>
                      <p className="text-[8px]">{t.labelPreview.card.noticeSub}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-b border-black px-3 py-2 text-xs">
                    <div>
                      <p className="text-[9px] uppercase text-neutral-700">
                        {t.labelPreview.card.courier}
                      </p>
                      <p className="font-bold">
                        {label.courier_name} [{label.courier_code}]
                      </p>
                    </div>
                    <div>
                      <p className="text-[9px] uppercase text-neutral-700">
                        {t.labelPreview.card.service}
                      </p>
                      <p className="font-bold">
                        {label.service_name}
                        {label.service_code ? ` [${label.service_code}]` : ''}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-[10px] text-neutral-700">{label.issue_date}</p>
                      <p className="font-mono font-bold">{label.weight_label}</p>
                    </div>
                  </div>

                  <div className="border-b border-black bg-white px-4 py-3 text-center">
                    <img
                      src={preview.barcode_png_data_uri}
                      alt={`${t.labelPreview.card.barcodeAltPrefix} ${preview.tracking_number}`}
                      width={320}
                      height={68}
                      className="mx-auto h-16 w-full max-w-[320px] object-contain"
                    />
                    <p className="mt-1.5 font-mono text-sm font-bold tracking-widest">
                      {preview.tracking_number}
                    </p>
                  </div>

                  <div className="border-b border-black p-3 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-800">
                      {t.labelPreview.card.recipientHeader}
                    </p>
                    <p className="mt-1 text-sm font-bold">{label.recipient.name}</p>
                    <p className="font-mono text-xs font-semibold">{label.recipient.phone}</p>
                    <p className="mt-1 leading-snug">{label.recipient.address}</p>
                    <p className="mt-0.5 text-neutral-800">{label.recipient.region_line}</p>
                    <p className="mt-1 flex items-center gap-2">
                      <span>{label.recipient.province}</span>
                      <span className="border border-black px-1.5 py-0.5 font-mono text-xs font-bold">
                        {label.recipient.postal_code}
                      </span>
                    </p>
                  </div>

                  <div className="border-b border-black p-3 text-xs">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-neutral-800">
                      {t.labelPreview.card.senderHeader}
                    </p>
                    <p className="mt-0.5 font-bold">
                      {label.sender.name} ({label.sender.phone})
                    </p>
                    <p className="text-[11px] leading-snug">{label.sender.address}</p>
                    <p className="text-[11px] text-neutral-800">
                      {label.sender.region_line} {label.sender.postal_code}
                    </p>
                  </div>

                  <div className="grid grid-cols-12 items-start">
                    <div className="col-span-8 p-3 text-[11px]">
                      <p className="text-[10px] font-bold uppercase tracking-wider">
                        {t.labelPreview.card.packageHeader} ({label.package_type})
                      </p>
                      {label.dimensions_label ? (
                        <p className="font-mono text-[10px] text-neutral-800">
                          Dim: {label.dimensions_label}
                        </p>
                      ) : null}
                      <ul className="mt-1 list-disc space-y-0.5 pl-4">
                        {label.items_summary.map((line, index) => (
                          <li key={index}>{line}</li>
                        ))}
                      </ul>
                      {label.remaining_items_count > 0 ? (
                        <p className="mt-0.5 text-[10px]">
                          +{label.remaining_items_count} {t.labelPreview.card.moreItems}
                        </p>
                      ) : null}
                      {label.notes ? (
                        <p className="mt-1 text-[10px]">
                          <strong>{t.labelPreview.card.notePrefix}</strong> {label.notes}
                        </p>
                      ) : null}
                      <p className="mt-2 text-[9px] leading-tight text-neutral-700">
                        {t.labelPreview.card.microDisclaimer}
                      </p>
                    </div>
                    <div className="col-span-4 border-l border-black p-2.5 text-center">
                      <img
                        src={preview.qr_png_data_uri}
                        alt={`${t.labelPreview.card.qrAltPrefix} ${preview.tracking_number}`}
                        width={96}
                        height={96}
                        className="mx-auto h-24 w-24 object-contain"
                      />
                      <p className="mt-1 font-mono text-[9px] font-bold">
                        {t.labelPreview.card.scanRef}
                      </p>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
