import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  cancelShipmentRequest,
  deleteShipmentRequest,
  fetchShipmentRequest,
  issueShipmentRequest,
  transitionShipmentStatusRequest,
} from '@/features/shipments/shipments-api';
import {
  downloadShipmentLabelPdfRequest,
  fetchPrintLogsRequest,
  formatPrintMethod,
  formatPrintResult,
  triggerBlobDownload,
} from '@/features/labels/labels-api';
import { fetchSettingsRequest } from '@/features/settings/settings-api';
import { useI18n } from '@/features/i18n/I18nContext';
import { formatLocaleCurrency, formatLocaleDateTime } from '@/features/i18n/translations';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, ShipmentStatusBadge, type ShipmentStatus } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/ui/form-field';
import { Alert, InternalBoundaryBanner } from '@/components/ui/alert';
import { Dialog } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { ErrorState, LoadingState } from '@/components/ui/data-state';
import { ApiError } from '@/lib/api-client';

export function ShipmentDetailPage() {
  const { id } = useParams();
  const shipmentId = Number(id);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { locale, t } = useI18n();

  const [feedback, setFeedback] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const shipmentQuery = useQuery({
    queryKey: ['shipments', shipmentId],
    queryFn: async () => (await fetchShipmentRequest(shipmentId)).data,
    enabled: Number.isFinite(shipmentId) && shipmentId > 0,
  });

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await fetchSettingsRequest()).data.settings,
  });

  const printLogsQuery = useQuery({
    queryKey: ['print-logs', { shipment_id: shipmentId }],
    queryFn: () => fetchPrintLogsRequest({ shipment_id: shipmentId, per_page: 5 }),
    enabled: Number.isFinite(shipmentId) && shipmentId > 0,
  });

  const quickDownloadMutation = useMutation({
    mutationFn: async () => {
      const paperSize = settingsQuery.data?.default_paper_size ?? '100x150mm';
      const { blob, filename } = await downloadShipmentLabelPdfRequest(
        shipmentId,
        paperSize,
        1,
        locale,
        'pdf_download',
      );
      triggerBlobDownload(
        blob,
        filename ?? `SHIPFLOW-${shipmentQuery.data?.tracking_number ?? shipmentId}-${paperSize}.pdf`,
      );
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['print-logs'] });
      setFeedback({ tone: 'success', message: t.shipmentDetail.pdfDownloadedFeedback });
    },
    onError: (error) => {
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.shipmentDetail.pdfErrorFallback,
      });
    },
  });

  const refreshAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['shipments', shipmentId] });
    void queryClient.invalidateQueries({ queryKey: ['shipments'] });
  };

  const issueMutation = useMutation({
    mutationFn: () => issueShipmentRequest(shipmentId),
    onSuccess: (response) => {
      refreshAll();
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.shipmentDetail.issueErrorFallback,
      });
    },
  });

  const transitionMutation = useMutation({
    mutationFn: (target: ShipmentStatus) => transitionShipmentStatusRequest(shipmentId, target),
    onSuccess: (response) => {
      refreshAll();
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.shipmentDetail.statusErrorFallback,
      });
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (reason: string) => cancelShipmentRequest(shipmentId, reason),
    onSuccess: (response) => {
      refreshAll();
      setCancelDialogOpen(false);
      setCancelReason('');
      setCancelError(null);
      setFeedback({ tone: 'success', message: response.message });
    },
    onError: (error) => {
      setCancelError(
        error instanceof ApiError ? error.message : t.shipmentDetail.cancelErrorFallback,
      );
    },
  });

  const deleteDraftMutation = useMutation({
    mutationFn: () => deleteShipmentRequest(shipmentId),
    onSuccess: () => {
      setDeleteDialogOpen(false);
      void queryClient.invalidateQueries({ queryKey: ['shipments'] });
      navigate('/shipments', { replace: true });
    },
    onError: (error) => {
      setDeleteDialogOpen(false);
      setFeedback({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.shipmentDetail.deleteErrorFallback,
      });
    },
  });

  if (shipmentQuery.isPending) {
    return (
      <LoadingState
        title={t.shipmentDetail.loadingTitle}
        description={t.shipmentDetail.loadingDesc}
      />
    );
  }

  if (shipmentQuery.isError || !shipmentQuery.data) {
    return (
      <ErrorState
        title={t.shipmentDetail.errorTitle}
        description={
          shipmentQuery.error instanceof ApiError
            ? shipmentQuery.error.message
            : t.shipmentDetail.errorFallback
        }
        onRetry={() => void shipmentQuery.refetch()}
      />
    );
  }

  const shipment = shipmentQuery.data;
  const nextStatusAction: Partial<
    Record<ShipmentStatus, { target: ShipmentStatus; label: string }>
  > = {
    ready_to_print: { target: 'printed', label: t.shipmentDetail.markPrinted },
    printed: { target: 'packed', label: t.shipmentDetail.markPacked },
    packed: { target: 'shipped', label: t.shipmentDetail.markShipped },
  };
  const nextAction = nextStatusAction[shipment.status];
  const canCancel = ['draft', 'ready_to_print', 'printed', 'packed'].includes(shipment.status);
  const canPrintLabel = Boolean(shipment.tracking_number) && shipment.status !== 'cancelled';

  const handleConfirmCancel = () => {
    const trimmed = cancelReason.trim();
    if (trimmed.length < 3) {
      setCancelError(t.shipmentDetail.cancelReasonMinError);
      return;
    }
    setCancelError(null);
    cancelMutation.mutate(trimmed);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={shipment.tracking_number ?? `${t.shipmentDetail.draftTitlePrefix}${shipment.id}`}
        description={
          shipment.tracking_number
            ? `${t.shipmentDetail.issuedDescPrefix} ${formatLocaleDateTime(shipment.issued_at, locale, t.common.notRecorded)}${t.shipmentDetail.issuedDescSuffix}`
            : t.shipmentDetail.unissuedDesc
        }
        meta={<ShipmentStatusBadge status={shipment.status} />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {shipment.status === 'draft' ? (
              <>
                <Button onClick={() => issueMutation.mutate()} isLoading={issueMutation.isPending}>
                  {t.shipmentDetail.issueTracking}
                </Button>
                <Link
                  to={`/shipments/${shipment.id}/edit`}
                  className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                >
                  {t.shipmentDetail.editDraft}
                </Link>
                <Button
                  variant="ghost"
                  isLoading={deleteDraftMutation.isPending}
                  onClick={() => setDeleteDialogOpen(true)}
                  className="text-[#b42318] dark:text-[#fca5a5]"
                >
                  {t.shipmentDetail.deleteDraft}
                </Button>
              </>
            ) : null}

            {canPrintLabel ? (
              <>
                <Link
                  to={`/shipments/${shipment.id}/label`}
                  className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
                >
                  {t.shipmentDetail.previewPrintLabel}
                </Link>
                <Button
                  variant="outline"
                  isLoading={quickDownloadMutation.isPending}
                  onClick={() => quickDownloadMutation.mutate()}
                >
                  {t.shipmentDetail.downloadPdf}
                </Button>
              </>
            ) : null}

            {nextAction ? (
              <Button
                variant={canPrintLabel ? 'secondary' : 'primary'}
                onClick={() => transitionMutation.mutate(nextAction.target)}
                isLoading={transitionMutation.isPending}
              >
                {nextAction.label}
              </Button>
            ) : null}

            {canCancel ? (
              <Button
                variant="outline"
                onClick={() => {
                  setCancelError(null);
                  setCancelDialogOpen(true);
                }}
              >
                {t.shipmentDetail.cancelShipment}
              </Button>
            ) : null}
          </div>
        }
      />

      <InternalBoundaryBanner />

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={
            feedback.tone === 'success'
              ? t.shipmentDetail.updatedTitle
              : t.shipmentDetail.actionFailedTitle
          }
        >
          {feedback.message}
        </Alert>
      ) : null}

      {shipment.status === 'cancelled' ? (
        <Alert tone="error" title={t.shipmentDetail.cancelledAlertTitle}>
          {t.shipmentDetail.reasonLabel} {shipment.cancellation_reason ?? t.shipmentDetail.noReason}{' '}
          {t.shipmentDetail.cancelledOn}{' '}
          {formatLocaleDateTime(shipment.cancelled_at, locale, t.common.notRecorded)}.
          {shipment.tracking_number
            ? ` ${t.shipmentDetail.reservedTrackingPrefix} ${shipment.tracking_number} ${t.shipmentDetail.reservedTrackingSuffix}`
            : ''}
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{t.shipmentDetail.senderSnapshotTitle}</CardTitle>
              <Badge tone="neutral">
                {shipment.tracking_number ? t.shipmentDetail.immutableBadge : t.statuses.draft}
              </Badge>
            </div>
            <CardDescription>{t.shipmentDetail.senderSnapshotDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-semibold text-[var(--text-primary)]">{shipment.sender_snapshot.name}</p>
            <p className="font-mono text-xs text-[var(--text-secondary)]">
              {shipment.sender_snapshot.phone}
            </p>
            <p className="pt-1 text-[var(--text-primary)]">{shipment.sender_snapshot.address}</p>
            <p className="text-[var(--text-secondary)]">
              {[
                shipment.sender_snapshot.subdistrict,
                shipment.sender_snapshot.district,
                shipment.sender_snapshot.city,
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            <p className="text-[var(--text-secondary)]">
              {shipment.sender_snapshot.province}{' '}
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {shipment.sender_snapshot.postal_code}
              </span>
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>{t.shipmentDetail.recipientSnapshotTitle}</CardTitle>
              <Badge tone="neutral">
                {shipment.tracking_number ? t.shipmentDetail.immutableBadge : t.statuses.draft}
              </Badge>
            </div>
            <CardDescription>{t.shipmentDetail.recipientSnapshotDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="font-semibold text-[var(--text-primary)]">
              {shipment.recipient_snapshot.name}
            </p>
            <p className="font-mono text-xs text-[var(--text-secondary)]">
              {shipment.recipient_snapshot.phone}
            </p>
            <p className="pt-1 text-[var(--text-primary)]">{shipment.recipient_snapshot.address}</p>
            <p className="text-[var(--text-secondary)]">
              {[
                shipment.recipient_snapshot.subdistrict,
                shipment.recipient_snapshot.district,
                shipment.recipient_snapshot.city,
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            <p className="text-[var(--text-secondary)]">
              {shipment.recipient_snapshot.province}{' '}
              <span className="font-mono font-medium text-[var(--text-primary)]">
                {shipment.recipient_snapshot.postal_code}
              </span>
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>{t.shipmentDetail.packageServiceTitle}</CardTitle>
            <CardDescription>{t.shipmentDetail.packageServiceDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-[var(--border-subtle)] p-3">
                <dt className="text-xs text-[var(--text-secondary)]">
                  {t.shipmentDetail.configuredCourier}
                </dt>
                <dd className="font-semibold text-[var(--text-primary)]">
                  {shipment.service_snapshot.courier_name} (
                  <span className="font-mono">{shipment.service_snapshot.courier_code}</span>)
                </dd>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-3">
                <dt className="text-xs text-[var(--text-secondary)]">
                  {t.shipmentDetail.serviceType}
                </dt>
                <dd className="font-semibold text-[var(--text-primary)]">
                  {shipment.service_snapshot.service_name ?? t.shipmentDetail.standardFallback}
                  {shipment.service_snapshot.service_code ? (
                    <span className="ml-1 font-mono text-xs text-[var(--text-secondary)]">
                      ({shipment.service_snapshot.service_code})
                    </span>
                  ) : null}
                </dd>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-3">
                <dt className="text-xs text-[var(--text-secondary)]">
                  {t.shipmentDetail.weightPackageType}
                </dt>
                <dd className="font-mono font-semibold text-[var(--text-primary)]">
                  {shipment.weight} kg ({shipment.package_type})
                </dd>
              </div>
              <div className="rounded-md border border-[var(--border-subtle)] p-3">
                <dt className="text-xs text-[var(--text-secondary)]">
                  {t.shipmentDetail.recordedCostLabel}
                </dt>
                <dd className="font-mono font-semibold text-[var(--text-primary)]">
                  {shipment.shipping_cost !== null
                    ? formatLocaleCurrency(shipment.shipping_cost, locale)
                    : t.common.notRecorded}
                </dd>
              </div>
            </dl>

            {shipment.dimensions ? (
              <p className="text-xs text-[var(--text-secondary)]">
                {t.shipmentDetail.dimensionsLabel}{' '}
                <span className="font-mono text-[var(--text-primary)]">
                  {shipment.dimensions.length_cm ?? '-'} x {shipment.dimensions.width_cm ?? '-'} x{' '}
                  {shipment.dimensions.height_cm ?? '-'}
                </span>
              </p>
            ) : null}

            {shipment.notes ? (
              <div className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                <p className="text-xs font-medium text-[var(--text-secondary)]">
                  {t.shipmentDetail.handlingNotes}
                </p>
                <p className="text-sm text-[var(--text-primary)]">{shipment.notes}</p>
              </div>
            ) : null}

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                {t.shipmentDetail.parcelItems}
              </h3>
              <ul className="divide-y divide-[var(--border-subtle)] rounded-md border border-[var(--border-subtle)]">
                {(shipment.items ?? []).map((item) => (
                  <li key={item.id} className="flex items-center justify-between px-3.5 py-2.5">
                    <span className="font-medium text-[var(--text-primary)]">{item.item_name}</span>
                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                      {t.shipmentDetail.qtyPrefix} {item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>{t.shipmentDetail.auditTrailTitle}</CardTitle>
            <CardDescription>{t.shipmentDetail.auditTrailDesc}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ol className="space-y-3">
              {(shipment.events ?? []).map((event) => (
                <li
                  key={event.id}
                  className="rounded-md border border-[var(--border-subtle)] px-3.5 py-2.5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <ShipmentStatusBadge status={event.to_status} />
                    <span className="font-mono text-xs text-[var(--text-secondary)]">
                      {formatLocaleDateTime(event.created_at, locale, t.common.notRecorded)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--text-primary)]">{event.description}</p>
                </li>
              ))}
            </ol>

            {(printLogsQuery.data?.data.length ?? 0) > 0 ? (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                    {t.shipmentDetail.recentPrintRequests}
                  </h3>
                  <Link
                    to="/print-logs"
                    className="text-xs font-semibold text-[var(--core-teal)] underline underline-offset-4"
                  >
                    {t.shipmentDetail.allHistory}
                  </Link>
                </div>
                <ul className="space-y-2">
                  {(printLogsQuery.data?.data ?? []).map((log) => {
                    const outcome = formatPrintResult(log.result, locale);
                    return (
                      <li
                        key={log.id}
                        className="rounded-md border border-[var(--border-subtle)] px-3 py-2 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <Badge tone={outcome.tone}>{outcome.label}</Badge>
                          <span className="font-mono text-[var(--text-secondary)]">
                            {log.paper_size} (x{log.copies})
                          </span>
                        </div>
                        <p className="mt-1 text-[var(--text-secondary)]">
                          {formatPrintMethod(log.print_method, locale)} |{' '}
                          {formatLocaleDateTime(log.created_at, locale, t.common.notRecorded)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="pt-2">
        <Link
          to="/shipments"
          className="text-sm font-semibold text-[var(--core-teal)] underline underline-offset-4 hover:opacity-85"
        >
          {t.shipmentDetail.backToList}
        </Link>
      </div>

      <Dialog
        open={cancelDialogOpen}
        onClose={() => setCancelDialogOpen(false)}
        title={t.shipmentDetail.cancelDialogTitle}
        description={
          shipment.tracking_number
            ? `${t.shipmentDetail.cancelDialogIssuedPrefix} ${shipment.tracking_number} ${t.shipmentDetail.cancelDialogIssuedSuffix}`
            : t.shipmentDetail.cancelDialogDraftDesc
        }
      >
        <div className="space-y-4">
          {cancelError ? (
            <Alert tone="error" title={t.shipmentDetail.cancelFailedTitle}>
              {cancelError}
            </Alert>
          ) : null}

          <FormField
            id="cancel-reason"
            label={t.shipmentDetail.cancelReasonLabel}
            required
            hint={t.shipmentDetail.cancelReasonHint}
          >
            <Input
              id="cancel-reason"
              value={cancelReason}
              onChange={(event) => setCancelReason(event.target.value)}
              placeholder={t.shipmentDetail.cancelReasonPlaceholder}
            />
          </FormField>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setCancelDialogOpen(false)}>
              {t.shipmentDetail.keepShipment}
            </Button>
            <Button
              variant="destructive"
              isLoading={cancelMutation.isPending}
              onClick={handleConfirmCancel}
            >
              {t.shipmentDetail.confirmCancellation}
            </Button>
          </div>
        </div>
      </Dialog>

      <ConfirmDialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        title={t.shipmentDetail.deleteDraftConfirmTitle}
        description={t.shipmentDetail.deleteDraftConfirmDesc}
        isLoading={deleteDraftMutation.isPending}
        onConfirm={() => deleteDraftMutation.mutate()}
      />
    </div>
  );
}
