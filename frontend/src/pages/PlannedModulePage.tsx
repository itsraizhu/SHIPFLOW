import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/ui/page-header';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/data-state';
import { InternalBoundaryBanner } from '@/components/ui/alert';
import { useI18n } from '@/features/i18n/I18nContext';

interface PlannedModulePageProps {
  title: string;
  phase: string;
  summary: string;
  scopeNotes: string;
  showBoundaryNotice?: boolean;
}

export function PlannedModulePage({
  title,
  phase,
  summary,
  scopeNotes,
  showBoundaryNotice = false,
}: PlannedModulePageProps) {
  const { t } = useI18n();

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={summary}
        meta={
          <Badge tone="neutral">
            {t.planned.comingInPrefix} {phase}
          </Badge>
        }
      />

      {showBoundaryNotice ? <InternalBoundaryBanner /> : null}

      <EmptyState
        title={`${title} ${t.planned.activatesIn} ${phase}`}
        description={scopeNotes}
        action={
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] transition-colors duration-150 hover:bg-[var(--accent-primary-hover)]"
          >
            {t.planned.returnToOverview}
          </Link>
        }
      />
    </div>
  );
}
