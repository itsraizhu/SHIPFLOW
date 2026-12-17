import { Link } from 'react-router-dom';
import { EmptyState } from '@/components/ui/data-state';
import { useI18n } from '@/features/i18n/I18nContext';

export function NotFoundPage() {
  const { t } = useI18n();

  return (
    <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] p-6">
      <div className="w-full max-w-lg">
        <EmptyState
          title={t.notFound.title}
          description={t.notFound.description}
          action={
            <Link
              to="/"
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-[var(--accent-primary)] px-4 text-sm font-semibold text-[var(--accent-on-primary)] hover:bg-[var(--accent-primary-hover)]"
            >
              {t.notFound.returnToOverview}
            </Link>
          }
        />
      </div>
    </div>
  );
}
