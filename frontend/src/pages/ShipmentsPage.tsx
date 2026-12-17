import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchShipmentsRequest } from '@/features/shipments/shipments-api';
import { fetchCouriersRequest } from '@/features/couriers/couriers-api';
import {
  downloadBulkShipmentLabelPdfRequest,
  triggerBlobDownload,
} from '@/features/labels/labels-api';
import { fetchSettingsRequest, type PaperSize } from '@/features/settings/settings-api';
import { useI18n } from '@/features/i18n/I18nContext';
import { formatLocaleDate } from '@/features/i18n/translations';
import { PageHeader } from '@/components/ui/page-header';
import { Alert, InternalBoundaryBanner } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Badge, ShipmentStatusBadge, type ShipmentStatus } from '@/components/ui/badge';
import { EmptyState, ErrorState, LoadingState } from '@/components/ui/data-state';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { ApiError } from '@/lib/api-client';

const STATUS_KEYS: ShipmentStatus[] = [
  'draft',
  'ready_to_print',
  'printed',
  'packed',
  'shipped',
  'cancelled',
];

export function ShipmentsPage() {
  const { locale, t } = useI18n();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [courierId, setCourierId] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [batchPaperSize, setBatchPaperSize] = useState<PaperSize>('100x150mm');
  const [paperInitialized, setPaperInitialized] = useState(false);
  const [batchNotice, setBatchNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(null);

  const hasFilters = Boolean(search.trim() || status || courierId || dateFrom || dateTo);
  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await fetchSettingsRequest()).data.settings,
  });

  useEffect(() => {
    if (!paperInitialized && settingsQuery.data?.default_paper_size) {
      setBatchPaperSize(settingsQuery.data.default_paper_size);
      setPaperInitialized(true);
    }
  }, [paperInitialized, settingsQuery.data]);

  const toggleSelection = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const bulkPdfMutation = useMutation({
    mutationFn: async () => {
      const { blob, filename } = await downloadBulkShipmentLabelPdfRequest({
        shipment_ids: selectedIds,
        paper_size: batchPaperSize,
        copies: 1,
        log_action: 'bulk_pdf_download',
        locale,
      });
      triggerBlobDownload(blob, filename ?? `SHIPFLOW-BATCH-${batchPaperSize}.pdf`);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['print-logs'] });
      setBatchNotice({
        tone: 'success',
        message:
          locale === 'id'
            ? `Berhasil mengunduh PDF gabungan ${batchPaperSize} untuk ${selectedIds.length} pengiriman terpilih.`
            : `Downloaded combined ${batchPaperSize} PDF for ${selectedIds.length} selected shipments.`,
      });
      setSelectedIds([]);
    },
    onError: (error) => {
      setBatchNotice({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.shipments.batchErrorFallback,
      });
    },
  });

  const couriersQuery = useQuery({
    queryKey: ['couriers'],
    queryFn: async () => (await fetchCouriersRequest(false)).data,
  });

  const shipmentsQuery = useQuery({
    queryKey: ['shipments', { search, status, courierId, dateFrom, dateTo, page }],
    queryFn: () =>
      fetchShipmentsRequest({
        search,
        status: status || undefined,
        courier_id: courierId || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        per_page: 15,
      }),
    enabled: !invalidDateRange,
  });

  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setCourierId('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const shipments = shipmentsQuery.data?.data ?? [];
  const meta = shipmentsQuery.data?.meta;

  const printableIdsOnPage = shipments
    .filter((s) => Boolean(s.tracking_number) && s.status !== 'cancelled')
    .map((s) => s.id);
  const allPrintableOnPageSelected =
    printableIdsOnPage.length > 0 && printableIdsOnPage.every((id) => selectedIds.includes(id));

  const toggleSelectAllOnPage = () => {
    if (allPrintableOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !printableIdsOnPage.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...printableIdsOnPage])));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.shipments.title}
        description={t.shipments.description}
        actions={
          <Link
            to="/shipments/new"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
          >
            {t.shipments.createShipment}
          </Link>
        }
      />

      <InternalBoundaryBanner />

      <section
        aria-label={t.shipments.filterAria}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="shipments-search">{t.shipments.searchLabel}</Label>
            <Input
              id="shipments-search"
              type="search"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder={t.shipments.searchPlaceholder}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shipments-status">{t.shipments.statusLabel}</Label>
            <Select
              id="shipments-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{t.shipments.allStatuses}</option>
              {STATUS_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t.statuses[key]}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shipments-courier">{t.shipments.courierLabel}</Label>
            <Select
              id="shipments-courier"
              value={courierId}
              onChange={(event) => {
                setCourierId(event.target.value);
                setPage(1);
              }}
            >
              <option value="">{t.shipments.allCouriers}</option>
              {(couriersQuery.data ?? []).map((courier) => (
                <option key={courier.id} value={String(courier.id)}>
                  {courier.name} ({courier.code})
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shipments-date-from">{t.shipments.dateFromLabel}</Label>
            <Input
              id="shipments-date-from"
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shipments-date-to">{t.shipments.dateToLabel}</Label>
            <Input
              id="shipments-date-to"
              type="date"
              value={dateTo}
              onChange={(event) => {
                setDateTo(event.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>

        {hasFilters ? (
          <div className="mt-3 flex justify-end">
            <Button variant="outline" size="sm" onClick={resetFilters}>
              {t.common.resetFilters}
            </Button>
          </div>
        ) : null}
      </section>

      {invalidDateRange ? <Alert tone="warning">{t.common.dateRangeInvalid}</Alert> : null}

      {batchNotice ? (
        <Alert
          tone={batchNotice.tone}
          title={batchNotice.tone === 'success' ? t.shipments.batchReadyTitle : t.shipments.batchErrorTitle}
        >
          {batchNotice.message}
        </Alert>
      ) : null}

      {selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--core-teal)] bg-[var(--core-teal-soft)] px-4 py-3 text-sm">
          <span className="font-semibold text-[var(--text-primary)]">
            {selectedIds.length}{' '}
            {selectedIds.length === 1 ? t.common.shipmentSingular : t.common.shipmentPlural}{' '}
            {t.shipments.batchSelectedSuffix}
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="batch-paper-size" className="sr-only">
              {t.shipments.batchPaperAria}
            </label>
            <Select
              id="batch-paper-size"
              value={batchPaperSize}
              onChange={(event) => setBatchPaperSize(event.target.value as PaperSize)}
              className="w-auto"
            >
              <option value="100x150mm">{t.shipments.paperThermalShort}</option>
              <option value="A4">{t.shipments.paperA4Short}</option>
            </Select>
            <Button
              size="sm"
              isLoading={bulkPdfMutation.isPending}
              onClick={() => bulkPdfMutation.mutate()}
            >
              {t.shipments.downloadCombinedPdf} ({selectedIds.length})
            </Button>
            <Button variant="outline" size="sm" onClick={() => setSelectedIds([])}>
              {t.shipments.clearSelection}
            </Button>
          </div>
        </div>
      ) : null}

      {invalidDateRange ? null : shipmentsQuery.isPending ? (
        <LoadingState title={t.shipments.loadingTitle} description={t.shipments.loadingDesc} />
      ) : shipmentsQuery.isError ? (
        <ErrorState
          title={t.shipments.errorTitle}
          description={
            shipmentsQuery.error instanceof ApiError
              ? shipmentsQuery.error.message
              : t.shipments.errorFallback
          }
          onRetry={() => void shipmentsQuery.refetch()}
        />
      ) : shipments.length === 0 ? (
        hasFilters ? (
          <EmptyState
            title={t.shipments.emptyFilteredTitle}
            description={t.shipments.emptyFilteredDesc}
            action={
              <Button variant="outline" onClick={resetFilters}>
                {t.common.resetFilters}
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={t.shipments.emptyTitle}
            description={t.shipments.emptyDesc}
            action={
              <Link
                to="/shipments/new"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
              >
                {t.shipments.createFirst}
              </Link>
            }
          />
        )
      ) : (
        <div className="space-y-4">
          <TableContainer>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">
                    <input
                      type="checkbox"
                      disabled={printableIdsOnPage.length === 0}
                      checked={allPrintableOnPageSelected}
                      onChange={toggleSelectAllOnPage}
                      aria-label={t.shipments.selectAllPageAria}
                      className="h-4 w-4 rounded border-[var(--border-control)] accent-[var(--accent-primary)]"
                    />
                  </TableHead>
                  <TableHead>{t.shipments.colTracking}</TableHead>
                  <TableHead>{t.shipments.colRecipient}</TableHead>
                  <TableHead>{t.shipments.colCourier}</TableHead>
                  <TableHead>{t.shipments.colPackage}</TableHead>
                  <TableHead>{t.shipments.colStatus}</TableHead>
                  <TableHead>{t.shipments.colDate}</TableHead>
                  <TableHead className="text-right">{t.shipments.colAction}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shipments.map((shipment) => {
                  const firstItem = shipment.items?.[0];
                  const itemCount = shipment.items?.length ?? 0;
                  const canSelect =
                    Boolean(shipment.tracking_number) && shipment.status !== 'cancelled';
                  return (
                    <TableRow key={shipment.id}>
                      <TableCell>
                        <input
                          type="checkbox"
                          disabled={!canSelect}
                          checked={selectedIds.includes(shipment.id)}
                          onChange={() => toggleSelection(shipment.id)}
                          aria-label={
                            canSelect
                              ? `Select ${shipment.tracking_number}`
                              : `#${shipment.id}`
                          }
                          className="h-4 w-4 rounded border-[var(--border-control)] accent-[var(--accent-primary)]"
                        />
                      </TableCell>
                      <TableCell>
                        {shipment.tracking_number ? (
                          <Link
                            to={`/shipments/${shipment.id}`}
                            className="font-mono text-xs font-semibold text-[var(--core-teal)] underline underline-offset-4 hover:opacity-85"
                          >
                            {shipment.tracking_number}
                          </Link>
                        ) : (
                          <div className="flex items-center gap-2">
                            <Badge tone="neutral">{t.shipments.unissued}</Badge>
                            <span className="font-mono text-xs text-[var(--text-secondary)]">
                              #{shipment.id}
                            </span>
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold text-[var(--text-primary)]">
                          {shipment.recipient_snapshot.name}
                        </p>
                        <p className="text-xs text-[var(--text-secondary)]">
                          {shipment.recipient_snapshot.city}, {shipment.recipient_snapshot.province}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-[var(--text-primary)]">
                          {shipment.service_snapshot.courier_name}
                        </p>
                        <p className="font-mono text-xs text-[var(--text-secondary)]">
                          {shipment.service_snapshot.courier_code}
                          {shipment.service_snapshot.service_name
                            ? ` / ${shipment.service_snapshot.service_name}`
                            : ''}
                        </p>
                      </TableCell>
                      <TableCell>
                        <p className="max-w-[200px] truncate text-sm">
                          {firstItem ? firstItem.item_name : shipment.package_type}
                          {itemCount > 1 ? ` (+${itemCount - 1})` : ''}
                        </p>
                        <p className="font-mono text-xs text-[var(--text-secondary)]">
                          {shipment.weight} kg ({shipment.package_type})
                        </p>
                      </TableCell>
                      <TableCell>
                        <ShipmentStatusBadge status={shipment.status} />
                      </TableCell>
                      <TableCell className="text-xs text-[var(--text-secondary)]">
                        {formatLocaleDate(
                          shipment.issued_at ?? shipment.created_at,
                          locale,
                          t.common.notIssued,
                        )}
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          to={`/shipments/${shipment.id}`}
                          className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          {t.shipments.viewDetails}
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {meta ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--text-secondary)]">
              <span>
                {t.shipments.pagePrefix} {meta.current_page} {t.shipments.pageOf} {meta.last_page} (
                {meta.total}{' '}
                {meta.total === 1 ? t.common.shipmentSingular : t.common.shipmentPlural})
              </span>
              {meta.last_page > 1 ? (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={meta.current_page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    {t.common.previous}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={meta.current_page >= meta.last_page}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    {t.common.next}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
