import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { useI18n } from '@/features/i18n/I18nContext';
import {
  formatLocaleCurrency,
  formatLocaleNumber,
  formatLocaleShortTime,
} from '@/features/i18n/translations';
import {
  fetchHealthRequest,
  fetchSettingsRequest,
} from '@/features/settings/settings-api';
import { fetchShipmentSummaryRequest } from '@/features/shipments/shipments-api';
import { fetchReportSummaryRequest } from '@/features/reports/reports-api';
import { PageHeader } from '@/components/ui/page-header';
import { InternalBoundaryBanner } from '@/components/ui/alert';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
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
import { getRuntimeLabel } from '@/lib/runtime';

const LIFECYCLE_STATUSES: ShipmentStatus[] = [
  'draft',
  'ready_to_print',
  'printed',
  'packed',
  'shipped',
  'cancelled',
];

export function OverviewPage() {
  const { user } = useAuth();
  const { locale, t } = useI18n();

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await fetchSettingsRequest()).data.settings,
  });

  const summaryQuery = useQuery({
    queryKey: ['shipments', 'summary'],
    queryFn: async () => (await fetchShipmentSummaryRequest()).data,
  });

  const reportQuery = useQuery({
    queryKey: ['reports', 'summary', { locale }],
    queryFn: async () => (await fetchReportSummaryRequest({ locale })).data,
  });

  const healthQuery = useQuery({
    queryKey: ['system', 'health'],
    queryFn: fetchHealthRequest,
    retry: 1,
  });

  const isLoading = settingsQuery.isPending || summaryQuery.isPending || reportQuery.isPending;
  const loadError = settingsQuery.isError
    ? settingsQuery.error
    : summaryQuery.isError
      ? summaryQuery.error
      : reportQuery.isError
        ? reportQuery.error
        : null;

  const summary = summaryQuery.data;
  const report = reportQuery.data;
  const paperLabel =
    settingsQuery.data?.default_paper_size === 'A4'
      ? t.overview.paperA4
      : t.overview.paperThermal;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.overview.title}
        description={t.overview.description}
        meta={<Badge tone="teal">{getRuntimeLabel(locale)}</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/reports"
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              {t.overview.openReports}
            </Link>
            <Link
              to="/shipments/new"
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)] active:bg-[var(--accent-primary-active)]"
            >
              {t.overview.createShipment}
            </Link>
          </div>
        }
      />

      <InternalBoundaryBanner />

      {isLoading ? (
        <LoadingState title={t.overview.loadingTitle} description={t.overview.loadingDesc} />
      ) : loadError ? (
        <ErrorState
          title={t.overview.errorTitle}
          description={loadError instanceof ApiError ? loadError.message : t.overview.errorFallback}
          retryLabel={t.overview.retryLabel}
          onRetry={() => {
            void settingsQuery.refetch();
            void summaryQuery.refetch();
            void reportQuery.refetch();
            void healthQuery.refetch();
          }}
        />
      ) : (
        <>
          <section aria-label={t.overview.totalsAria} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t.overview.totalShipments}</CardDescription>
                <CardTitle className="font-mono text-2xl">{report?.totals.total ?? 0}</CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {t.overview.issuedTrackingIds} {report?.totals.issued ?? 0}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t.overview.readyToPrint}</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {report?.totals.ready_to_print ?? 0}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {t.overview.printRequestsLogged} {report?.totals.print_requests_count ?? 0}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t.overview.recordedWeight}</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {formatLocaleNumber(report?.totals.active_weight_kg ?? 0, locale, 2)} kg
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {t.overview.weightSubtitle}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>{t.overview.recordedCost}</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {formatLocaleCurrency(report?.totals.recorded_shipping_cost ?? 0, locale)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-[var(--text-secondary)]">
                {t.overview.costSubtitle}
              </CardContent>
            </Card>
          </section>

          <section aria-label={t.overview.lifecycleTitle} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                {t.overview.lifecycleTitle}
              </h2>
              <span className="text-xs text-[var(--text-secondary)]">
                {t.overview.defaultFormatLabel}{' '}
                <strong className="text-[var(--text-primary)]">{paperLabel}</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {LIFECYCLE_STATUSES.map((statusKey) => (
                <div
                  key={statusKey}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5"
                >
                  <ShipmentStatusBadge status={statusKey} />
                  <p className="mt-2 font-mono text-2xl font-bold text-[var(--text-primary)]">
                    {summary?.counts[statusKey] ?? 0}
                  </p>
                </div>
              ))}
            </div>
          </section>

          <section aria-label={t.overview.recentTitle} className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle>{t.overview.recentTitle}</CardTitle>
                <CardDescription>
                  {t.overview.recentDescPrefix} {user?.email}.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-5">
                {(summary?.recent_shipments.length ?? 0) === 0 ? (
                  <EmptyState
                    title={t.overview.noShipmentsTitle}
                    description={t.overview.noShipmentsDesc}
                    action={
                      <Link
                        to="/shipments/new"
                        className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
                      >
                        {t.overview.createFirstShipment}
                      </Link>
                    }
                  />
                ) : (
                  <TableContainer>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t.overview.colTracking}</TableHead>
                          <TableHead>{t.overview.colRecipient}</TableHead>
                          <TableHead>{t.overview.colStatus}</TableHead>
                          <TableHead className="text-right">{t.overview.colAction}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {(summary?.recent_shipments ?? []).map((shipment) => (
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
                )}

                {(report?.recent_activity.events.length ?? 0) > 0 ? (
                  <div className="space-y-2">
                    <h3 className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t.overview.latestEventsTitle}
                    </h3>
                    <ul className="space-y-2">
                      {(report?.recent_activity.events ?? []).slice(0, 5).map((event) => (
                        <li
                          key={event.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <Link
                              to={`/shipments/${event.shipment_id}`}
                              className="font-mono font-semibold text-[var(--core-teal)] underline underline-offset-4"
                            >
                              {event.tracking_number ?? `${t.statuses.draft} #${event.shipment_id}`}
                            </Link>
                            <span className="ml-2 text-[var(--text-primary)]">
                              {event.description}
                            </span>
                          </div>
                          <span className="font-mono text-[var(--text-secondary)]">
                            {formatLocaleShortTime(event.created_at, locale)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardContent>
              <CardFooter>
                <Link
                  to="/shipments"
                  className="text-xs font-semibold text-[var(--core-teal)] underline underline-offset-4"
                >
                  {t.overview.openFullLedger}
                </Link>
                <Link
                  to="/print-logs"
                  className="text-xs font-semibold text-[var(--core-teal)] underline underline-offset-4"
                >
                  {t.overview.viewPrintHistory}
                </Link>
              </CardFooter>
            </Card>

            <div className="space-y-5 lg:col-span-5">
              <Card>
                <CardHeader>
                  <CardTitle>{t.overview.courierVolumeTitle}</CardTitle>
                  <CardDescription>{t.overview.courierVolumeDesc}</CardDescription>
                </CardHeader>
                <CardContent>
                  {(report?.by_courier.length ?? 0) === 0 ? (
                    <p className="text-sm text-[var(--text-secondary)]">
                      {t.overview.noCourierVolume}
                    </p>
                  ) : (
                    <ul className="space-y-3">
                      {(report?.by_courier ?? []).map((row) => (
                        <li key={row.courier_id} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {row.courier_name} ({row.courier_code})
                            </span>
                            <span className="font-mono text-[var(--text-secondary)]">
                              {row.shipments_count} ({row.share_percent}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded bg-[var(--bg-subtle)]">
                            <div
                              className="h-full rounded bg-[var(--core-teal)]"
                              style={{ width: `${Math.max(4, Math.round(row.share_percent))}%` }}
                            />
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t.overview.directoryTitle}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2">
                    <span className="text-[var(--text-secondary)]">{t.overview.apiService}</span>
                    {healthQuery.isPending ? (
                      <span className="text-xs text-[var(--text-secondary)]">
                        {t.overview.checking}
                      </span>
                    ) : healthQuery.isError ? (
                      <Badge tone="danger">{t.overview.unreachable}</Badge>
                    ) : (
                      <Badge tone="success">
                        {t.overview.connectedPrefix} ({healthQuery.data.version})
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2">
                    <Link to="/senders" className="font-medium underline-offset-4 hover:underline">
                      {t.overview.senderProfiles}
                    </Link>
                    <span className="font-mono text-xs">{summary?.directory.senders_count ?? 0}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2">
                    <Link to="/couriers" className="font-medium underline-offset-4 hover:underline">
                      {t.overview.activeCouriers}
                    </Link>
                    <span className="font-mono text-xs">
                      {summary?.directory.active_couriers_count ?? 0}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-md border border-[var(--border-subtle)] px-3 py-2">
                    <Link to="/recipients" className="font-medium underline-offset-4 hover:underline">
                      {t.overview.savedRecipients}
                    </Link>
                    <span className="font-mono text-xs">
                      {summary?.directory.recipients_count ?? 0}
                    </span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
