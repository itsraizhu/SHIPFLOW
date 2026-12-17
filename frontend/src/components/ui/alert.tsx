import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/features/i18n/I18nContext';
import { AlertCircleIcon, CheckCircleIcon, ShieldNoticeIcon } from './icons';

export type AlertTone = 'info' | 'warning' | 'success' | 'error';

const toneStyles: Record<AlertTone, string> = {
  info: 'border-[#1e4d5c]/35 bg-[var(--core-teal-soft)] text-[var(--text-primary)]',
  warning:
    'border-[#ca8a04]/50 bg-[#fefce8] text-[#713f12] dark:border-[#eab308]/45 dark:bg-[#28210d] dark:text-[#fef08a]',
  success:
    'border-[#15803d]/40 bg-[#f0fdf4] text-[#14532d] dark:border-[#22c55e]/40 dark:bg-[#0e2617] dark:text-[#bbf7d0]',
  error:
    'border-[#d92d20]/45 bg-[#fef3f2] text-[#912018] dark:border-[#f87171]/45 dark:bg-[#2a1215] dark:text-[#fecaca]',
};

interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}

export function Alert({ tone = 'info', title, children, className }: AlertProps) {
  const role = tone === 'error' ? 'alert' : 'status';
  const Icon =
    tone === 'error'
      ? AlertCircleIcon
      : tone === 'success'
        ? CheckCircleIcon
        : ShieldNoticeIcon;

  return (
    <div
      role={role}
      className={cn(
        'flex items-start gap-3 rounded-lg border px-4 py-3 text-sm',
        toneStyles[tone],
        className,
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0 space-y-0.5">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
}

export function InternalBoundaryBanner({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <Alert tone="warning" title={t.boundary.title} className={className}>
      {t.boundary.bodyBeforeCode}
      <span className="font-mono font-semibold">SF-YYYYMMDD-XXXXX</span>
      {t.boundary.bodyAfterCode}
    </Alert>
  );
}
