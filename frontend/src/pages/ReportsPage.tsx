import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { fetchCouriersRequest } from '@/features/couriers/couriers-api';
import {
  downloadReportCsvRequest,
  downloadReportPdfRequest,
  fetchReportShipmentsRequest,
  fetchReportSummaryRequest,
  type ReportFilters,
} from '@/features/reports/reports-api';
import { triggerBlobDownload } from '@/features/labels/labels-api';
import { useI18n } from '@/features/i18n/I18nContext';
import { formatLocaleCurrency, formatLocaleNumber } from '@/features/i18n/translations';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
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

export function ReportsPage() {
  const { locale, t } = useI18n();
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [status, setStatus] = useState('');
  const [courierId, setCourierId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [exportNotice, setExportNotice] = useState<{ tone: 'success' | 'error'; message: string } | null>(
    null,
  );

  const invalidDateRange = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  const filters: ReportFilters = {
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    status: status || undefined,
    courier_id: courierId || undefined,
    search: search.trim() || undefined,
    locale,
  };

  const hasFilters = Boolean(dateFrom || dateTo || status || courierId || search.trim());

  const couriersQuery = useQuery({
    queryKey: ['couriers'],
    queryFn: async () => (await fetchCouriersRequest(false)).data,
  });

  const summaryQuery = useQuery({
    queryKey: ['reports', 'summary', filters],
    queryFn: async () => (await fetchReportSummaryRequest(filters)).data,
    enabled: !invalidDateRange,
  });

  const shipmentsQuery = useQuery({
    queryKey: ['reports', 'shipments', { ...filters, page }],
    queryFn: () => fetchReportShipmentsRequest({ ...filters, page, per_page: 15 }),
    enabled: !invalidDateRange,
  });

  const csvExportMutation = useMutation({
    mutationFn: async () => {
      const { blob, filename } = await downloadReportCsvRequest(filters);
      triggerBlobDownload(blob, filename ?? 'SHIPFLOW-shipments-report.csv');
    },
    onSuccess: () => {
      setExportNotice({ tone: 'success', message: t.reports.csvSuccess });
    },
    onError: (error) => {
      setExportNotice({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.reports.csvError,
      });
    },
  });

  const pdfExportMutation = useMutation({
    mutationFn: async () => {
      const { blob, filename } = await downloadReportPdfRequest(filters);
      triggerBlobDownload(blob, filename ?? 'SHIPFLOW-shipments-report.pdf');
    },
    onSuccess: () => {
      setExportNotice({ tone: 'success', message: t.reports.pdfSuccess });
    },
    onError: (error) => {
      setExportNotice({
        tone: 'error',
        message: error instanceof ApiError ? error.message : t.reports.pdfError,
      });
    },
  });

  const resetFilters = () => {
    setDateFrom('');
    setDateTo('');
    setStatus('');
    setCourierId('');
    setSearch('');
    setPage(1);
  };

  const summary = summaryQuery.data;
  const maxDailyCount = Math.max(1, ...(summary?.by_date.map((r) => r.shipments_count) ?? [1]));
  const shipments = shipmentsQuery.data?.data ?? [];
  const meta = shipmentsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.reports.title}
        description={t.reports.description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              disabled={invalidDateRange}
              isLoading={csvExportMutation.isPending}
              onClick={() => csvExportMutation.mutate()}
            >
              {t.reports.exportCsv}
            </Button>
            <Button
              disabled={invalidDateRange}
              isLoading={pdfExportMutation.isPending}
              onClick={() => pdfExportMutation.mutate()}
            >
              {t.reports.exportPdf}
            </Button>
          </div>
        }
      />

      <Alert tone="info" title={t.reports.costAlertTitle}>
        {t.reports.costAlertBody}
      </Alert>

      {exportNotice ? (
        <Alert
          tone={exportNotice.tone}
          title={exportNotice.tone === 'success' ? t.reports.exportComplete : t.reports.exportFailed}
        >
          {exportNotice.message}
        </Alert>
      ) : null}

      <section
        aria-label={t.reports.filterAria}
        className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4"
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="report-search">{t.shipments.searchLabel}</Label>
            <Input
              id="report-search"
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
            <Label htmlFor="report-status">{t.shipments.statusLabel}</Label>
            <Select
              id="report-status"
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
            <Label htmlFor="report-courier">{t.shipments.courierLabel}</Label>
            <Select
              id="report-courier"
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
            <Label htmlFor="report-date-from">{t.shipments.dateFromLabel}</Label>
            <Input
              id="report-date-from"
              type="date"
              value={dateFrom}
              onChange={(event) => {
                setDateFrom(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="report-date-to">{t.shipments.dateToLabel}</Label>
            <Input
              id="report-date-to"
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

      {invalidDateRange ? null : summaryQuery.isPending ? (
        <LoadingState
          title={t.reports.loadingSummaryTitle}
          description={t.reports.loadingSummaryDesc}
        />
      ) : summaryQuery.isError ? (
        <ErrorState
          title={t.reports.errorSummaryTitle}
          description={
            summaryQuery.error instanceof ApiError
              ? summaryQuery.error.message
              : t.reports.errorSummaryFallback
          }
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : summary ? (
        <>
          <section aria-label={t.reports.metricsAria} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t.reports.matchingShipments}</CardDescription>
                <CardTitle className="font-mono text-2xl">{summary.totals.total}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {t.reports.issuedLabel} {summary.totals.issued} | {t.reports.draftLabel}{' '}
                {summary.totals.draft} | {t.reports.cancelledLabel} {summary.totals.cancelled}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t.reports.activeWeightLabel}</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {formatLocaleNumber(summary.totals.active_weight_kg, locale, 2)} kg
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {t.reports.excludesCancelledPrefix}
                {formatLocaleNumber(summary.totals.all_weight_kg, locale, 2)} kg{' '}
                {t.reports.excludesCancelledSuffix}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t.reports.activeCostLabel}</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {formatLocaleCurrency(summary.totals.recorded_shipping_cost, locale)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {t.reports.costHint}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t.reports.loggedPrintsLabel}</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {summary.totals.print_requests_count}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {t.reports.totalCopiesPrefix} {summary.totals.printed_copies_count}
              </CardContent>
            </Card>
          </section>

          <section className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>{t.reports.dailyTitle}</CardTitle>
                <CardDescription>{t.reports.dailyDesc}</CardDescription>
              </CardHeader>
              <CardContent>
                {summary.by_date.length === 0 ? (
                  <EmptyState
                    title={t.reports.noDailyTitle}
                    description={t.reports.noDailyDesc}
                  />
                ) : (
                  <ul className="space-y-3">
                    {summary.by_date.map((row) => {
                      const widthPercent = Math.max(
                        6,
                        Math.round((row.shipments_count / maxDailyCount) * 100),
                      );
                      return (
                        <li key={row.date} className="space-y-1 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="font-mono font-semibold text-[var(--text-primary)]">
                              {row.date}
                            </span>
                            <span className="font-mono text-[var(--text-secondary)]">
                              {row.shipments_count} {t.common.shipmentPlural} ({row.issued_count}{' '}
                              {t.reports.issuedShort}) |{' '}
                              {formatLocaleNumber(row.total_weight_kg, locale, 2)} kg |{' '}
                              {t.reports.costShort}{' '}
                              {formatLocaleCurrency(row.recorded_shipping_cost, locale)}
                            </span>
                          </div>
                          <div className="h-2.5 w-full overflow-hidden rounded bg-[var(--bg-subtle)]">
                            <div
                              className="h-full rounded bg-[var(--core-teal)]"
                              style={{ width: `${widthPercent}%` }}
                            />
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-5">
              <CardHeader>
                <CardTitle>{t.reports.courierTitle}</CardTitle>
                <CardDescription>{t.reports.courierDesc}</CardDescription>
              </CardHeader>
              <CardContent>
                {summary.by_courier.length === 0 ? (
                  <EmptyState
                    title={t.reports.noCourierTitle}
                    description={t.reports.noCourierDesc}
                  />
                ) : (
                  <ul className="space-y-3.5">
                    {summary.by_courier.map((row) => (
                      <li key={row.courier_id} className="space-y-1 text-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {row.courier_name}
                            </span>
                            <Badge tone="neutral" className="font-mono">
                              {row.courier_code}
                            </Badge>
                          </div>
                          <span className="font-mono text-xs font-semibold text-[var(--text-primary)]">
                            {row.shipments_count} ({row.share_percent}%)
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded bg-[var(--bg-subtle)]">
                          <div
                            className="h-full rounded bg-[var(--core-teal)]"
                            style={{ width: `${Math.max(4, Math.round(row.share_percent))}%` }}
                          />
                        </div>
                        <p className="font-mono text-xs text-[var(--text-secondary)]">
                          {formatLocaleNumber(row.total_weight_kg, locale, 2)} kg |{' '}
                          {t.reports.userEnteredCostShort}{' '}
                          {formatLocaleCurrency(row.recorded_shipping_cost, locale)}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </section>
        </>
      ) : null}

      {invalidDateRange ? null : (
        <section aria-label={t.reports.tableSectionTitle} className="space-y-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            {t.reports.tableSectionTitle}
          </h2>

          {shipmentsQuery.isPending ? (
            <LoadingState
              title={t.reports.loadingRowsTitle}
              description={t.reports.loadingRowsDesc}
            />
          ) : shipmentsQuery.isError ? (
            <ErrorState
              title={t.reports.errorRowsTitle}
              description={
                shipmentsQuery.error instanceof ApiError
                  ? shipmentsQuery.error.message
                  : t.reports.errorRowsFallback
              }
              onRetry={() => void shipmentsQuery.refetch()}
            />
          ) : shipments.length === 0 ? (
            <EmptyState
              title={t.reports.emptyTitle}
              description={hasFilters ? t.reports.emptyFilteredDesc : t.reports.emptyDefaultDesc}
              action={
                hasFilters ? (
                  <Button variant="outline" onClick={resetFilters}>
                    {t.common.resetFilters}
                  </Button>
                ) : (
                  <Link
                    to="/shipments/new"
                    className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)]"
                  >
                    {t.shipments.createShipment}
                  </Link>
                )
              }
            />
          ) : (
            <div className="space-y-4">
              <TableContainer>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t.reports.colTracking}</TableHead>
                      <TableHead>{t.reports.colRecipient}</TableHead>
                      <TableHead>{t.reports.colCourier}</TableHead>
                      <TableHead>{t.reports.colWeight}</TableHead>
                      <TableHead>{t.reports.colCost}</TableHead>
                      <TableHead>{t.reports.colStatus}</TableHead>
                      <TableHead className="text-right">{t.reports.colAction}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {shipments.map((shipment) => (
                      <TableRow key={shipment.id}>
                        <TableCell className="font-mono text-xs font-semibold">
                          {shipment.tracking_number ?? `${t.statuses.draft} #${shipment.id}`}
                        </TableCell>
                        <TableCell>
                          <p className="font-medium">{shipment.recipient_snapshot.name}</p>
                          <p className="text-xs text-[var(--text-secondary)]">
                            {shipment.recipient_snapshot.city}
                          </p>
                        </TableCell>
                        <TableCell className="text-xs">
                          {shipment.service_snapshot.courier_name} (
                          <span className="font-mono">
                            {shipment.service_snapshot.courier_code}
                          </span>
                          )
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {formatLocaleNumber(shipment.weight, locale, 2)} kg
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {shipment.shipping_cost !== null
                            ? formatLocaleCurrency(shipment.shipping_cost, locale)
                            : t.common.notRecorded}
                        </TableCell>
                        <TableCell>
                          <ShipmentStatusBadge status={shipment.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            to={`/shipments/${shipment.id}`}
                            className="text-xs font-semibold text-[var(--core-teal)] underline underline-offset-4"
                          >
                            {t.common.open}
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>

              {meta && meta.last_page > 1 ? (
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--text-secondary)]">
                  <span>
                    {t.shipments.pagePrefix} {meta.current_page} {t.shipments.pageOf}{' '}
                    {meta.last_page} ({meta.total} {t.common.shipmentPlural})
                  </span>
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
                </div>
              ) : null}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
