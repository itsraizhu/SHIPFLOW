import type { ReactNode } from 'react';
import { AlertCircleIcon } from './icons';
import { Button } from './button';
import { useI18n } from '@/features/i18n/I18nContext';
import { cn } from '@/lib/utils';

interface LoadingStateProps {
  title: string;
  description?: string;
  className?: string;
}

export function LoadingState({ title, description, className }: LoadingStateProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex flex-col items-start gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5',
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-[var(--border-control)] border-t-[var(--accent-primary)]"
          aria-hidden="true"
        />
        <p className="text-sm font-semibold text-[var(--text-primary)]">{title}</p>
      </div>
      {description ? (
        <p className="text-sm text-[var(--text-secondary)]">{description}</p>
      ) : null}
    </div>
  );
}

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-start gap-3 rounded-lg border border-dashed border-[var(--border-control)] bg-[var(--bg-surface)] p-6',
        className,
      )}
    >
      <div className="space-y-1">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
        <p className="max-w-xl text-sm text-[var(--text-secondary)]">{description}</p>
      </div>
      {action ? <div className="pt-1">{action}</div> : null}
    </div>
  );
}

interface ErrorStateProps {
  title: string;
  description: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel,
  className,
}: ErrorStateProps) {
  const { t } = useI18n();
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-start gap-3 rounded-lg border border-[#d92d20]/45 bg-[#fef3f2] p-5 text-[#912018] dark:border-[#f87171]/45 dark:bg-[#2a1215] dark:text-[#fecaca]',
        className,
      )}
    >
      <div className="flex items-start gap-2.5">
        <AlertCircleIcon className="mt-0.5 h-5 w-5 shrink-0" />
        <div className="space-y-1">
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-sm">{description}</p>
        </div>
      </div>
      {onRetry ? (
        <Button variant="outline" size="sm" onClick={onRetry}>
          {retryLabel ?? t.common.retryRequest}
        </Button>
      ) : null}
    </div>
  );
}
