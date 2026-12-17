import type { HTMLAttributes } from 'react';
import { useI18n } from '@/features/i18n/I18nContext';
import { cn } from '@/lib/utils';

export type BadgeTone = 'neutral' | 'teal' | 'warning' | 'success' | 'danger';

const toneClasses: Record<BadgeTone, string> = {
  neutral:
    'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-primary)]',
  teal:
    'border-[#1e4d5c]/30 bg-[var(--core-teal-soft)] text-[var(--core-teal)]',
  warning:
    'border-[#ca8a04]/40 bg-[#fefce8] text-[#854d0e] dark:border-[#eab308]/40 dark:bg-[#2b2410] dark:text-[#fde047]',
  success:
    'border-[#15803d]/35 bg-[#f0fdf4] text-[#166534] dark:border-[#22c55e]/35 dark:bg-[#0f2918] dark:text-[#86efac]',
  danger:
    'border-[#d92d20]/35 bg-[#fef3f2] text-[#b42318] dark:border-[#f87171]/35 dark:bg-[#2c1215] dark:text-[#fca5a5]',
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium',
        toneClasses[tone],
        className,
      )}
      {...props}
    />
  );
}

export type ShipmentStatus =
  | 'draft'
  | 'ready_to_print'
  | 'printed'
  | 'packed'
  | 'shipped'
  | 'cancelled';

const statusTone: Record<ShipmentStatus, BadgeTone> = {
  draft: 'neutral',
  ready_to_print: 'teal',
  printed: 'teal',
  packed: 'warning',
  shipped: 'success',
  cancelled: 'danger',
};

export function ShipmentStatusBadge({ status }: { status: ShipmentStatus }) {
  const { t } = useI18n();
  return <Badge tone={statusTone[status]}>{t.statuses[status]}</Badge>;
}
