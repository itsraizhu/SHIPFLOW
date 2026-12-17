import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  fetchPrintLogsRequest,
  formatPrintMethod,
  formatPrintResult,
} from '@/features/labels/labels-api';
import { useI18n } from '@/features/i18n/I18nContext';
import { formatLocaleDateTime } from '@/features/i18n/translations';
import { PageHeader } from '@/components/ui/page-header';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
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

export function PrintHistoryPage() {
  const { locale, t } = useI18n();
  const [paperSize, setPaperSize] = useState('');
  const [printMethod, setPrintMethod] = useState('');
  const [page, setPage] = useState(1);

  const hasFilters = Boolean(paperSize || printMethod);

  const logsQuery = useQuery({
    queryKey: ['print-logs', { paperSize, printMethod, page }],
    queryFn: () =>
      fetchPrintLogsRequest({
        paper_size: paperSize || undefined,
        print_method: printMethod || undefined,
        page,
        per_page: 15,
      }),
  });

  const resetFilters = () => {
    setPaperSize('');
    setPrintMethod('');
    setPage(1);
  };

  const logs = logsQuery.data?.data ?? [];
  const meta = logsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.printHistory.title}
        description={t.printHistory.description}
        actions={
          <Link
            to="/shipments"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
          >
            {t.printHistory.selectShipments}
          </Link>
        }
      />

      <Alert tone="info" title={t.printHistory.infoTitle}>
        {t.printHistory.infoBody}
      </Alert>

      <section
        aria-label={t.printHistory.filterAria}
        className="flex flex-col gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 sm:flex-row sm:items-end"
      >
        <div className="w-full space-y-1.5 sm:max-w-xs">
          <Label htmlFor="print-filter-paper">{t.printHistory.paperSizeLabel}</Label>
          <Select
            id="print-filter-paper"
            value={paperSize}
            onChange={(event) => {
              setPaperSize(event.target.value);
              setPage(1);
            }}
          >
            <option value="">{t.printHistory.allPaperSizes}</option>
            <option value="100x150mm">{t.printHistory.paperThermal}</option>
            <option value="A4">{t.printHistory.paperA4}</option>
          </Select>
        </div>

        <div className="w-full space-y-1.5 sm:max-w-xs">
          <Label htmlFor="print-filter-method">{t.printHistory.printMethodLabel}</Label>
          <Select
            id="print-filter-method"
            value={printMethod}
            onChange={(event) => {
              setPrintMethod(event.target.value);
              setPage(1);
            }}
          >
            <option value="">{t.printHistory.allMethods}</option>
            <option value="browser_print_dialog">{t.printMethods.browser_print_dialog}</option>
            <option value="pdf_download">{t.printMethods.pdf_download}</option>
            <option value="bulk_pdf_download">{t.printMethods.bulk_pdf_download}</option>
            <option value="bulk_browser_print">{t.printMethods.bulk_browser_print}</option>
          </Select>
        </div>

        {hasFilters ? (
          <Button variant="outline" onClick={resetFilters}>
            {t.common.resetFilters}
          </Button>
        ) : null}
      </section>

      {logsQuery.isPending ? (
        <LoadingState title={t.printHistory.loadingTitle} description={t.printHistory.loadingDesc} />
      ) : logsQuery.isError ? (
        <ErrorState
          title={t.printHistory.errorTitle}
          description={
            logsQuery.error instanceof ApiError
              ? logsQuery.error.message
              : t.printHistory.errorFallback
          }
          onRetry={() => void logsQuery.refetch()}
        />
      ) : logs.length === 0 ? (
        hasFilters ? (
          <EmptyState
            title={t.printHistory.emptyFilteredTitle}
            description={t.printHistory.emptyFilteredDesc}
            action={
              <Button variant="outline" onClick={resetFilters}>
                {t.common.resetFilters}
              </Button>
            }
          />
        ) : (
          <EmptyState
            title={t.printHistory.emptyTitle}
            description={t.printHistory.emptyDesc}
            action={
              <Link
                to="/shipments"
                className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
              >
                {t.printHistory.openLedger}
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
                  <TableHead>{t.printHistory.colTimestamp}</TableHead>
                  <TableHead>{t.printHistory.colShipment}</TableHead>
                  <TableHead>{t.printHistory.colRecipient}</TableHead>
                  <TableHead>{t.printHistory.colPaper}</TableHead>
                  <TableHead>{t.printHistory.colCopies}</TableHead>
                  <TableHead>{t.printHistory.colMethod}</TableHead>
                  <TableHead>{t.printHistory.colOutcome}</TableHead>
                  <TableHead className="text-right">{t.printHistory.colAction}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => {
                  const outcome = formatPrintResult(log.result, locale);
                  return (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-xs text-[var(--text-secondary)]">
                        {formatLocaleDateTime(log.created_at, locale)}
                      </TableCell>
                      <TableCell>
                        <Link
                          to={`/shipments/${log.shipment_id}`}
                          className="font-mono text-xs font-semibold text-[var(--core-teal)] underline underline-offset-4"
                        >
                          {log.tracking_number ?? `#${log.shipment_id}`}
                        </Link>
                      </TableCell>
                      <TableCell className="text-sm">
                        {log.recipient_name ?? t.common.unknown}
                      </TableCell>
                      <TableCell className="font-mono text-xs">{log.paper_size}</TableCell>
                      <TableCell className="font-mono text-xs">{log.copies}</TableCell>
                      <TableCell className="text-xs">
                        {formatPrintMethod(log.print_method, locale)}
                      </TableCell>
                      <TableCell>
                        <Badge tone={outcome.tone}>{outcome.label}</Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Link
                          to={`/shipments/${log.shipment_id}/label`}
                          className="inline-flex min-h-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        >
                          {t.printHistory.openLabel}
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>

          {meta && meta.last_page > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-[var(--text-secondary)]">
              <span>
                {t.shipments.pagePrefix} {meta.current_page} {t.shipments.pageOf} {meta.last_page} (
                {meta.total} {t.printHistory.eventsLabel})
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
    </div>
  );
}
