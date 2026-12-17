import { useI18n } from '@/features/i18n/I18nContext';
import type { Locale } from '@/features/i18n/translations';
import { cn } from '@/lib/utils';

interface LanguageSwitcherProps {
  onSelectLocale?: (locale: Locale) => void;
  className?: string;
}

export function LanguageSwitcher({ onSelectLocale, className }: LanguageSwitcherProps) {
  const { locale, setLocale, t } = useI18n();

  const handleChoose = (next: Locale) => {
    if (next === locale) return;
    setLocale(next);
    onSelectLocale?.(next);
  };

  return (
    <div
      role="group"
      aria-label={t.nav.languageSwitcherAria}
      className={cn(
        'inline-flex min-h-11 items-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] p-0.5 text-xs font-semibold',
        className,
      )}
    >
      <button
        type="button"
        onClick={() => handleChoose('id')}
        aria-pressed={locale === 'id'}
        className={cn(
          'inline-flex min-h-9 min-w-9 items-center justify-center rounded px-2 font-mono transition-colors duration-150',
          locale === 'id'
            ? 'bg-[var(--core-teal)] text-white dark:text-[#0f1216]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
        )}
      >
        ID
      </button>
      <button
        type="button"
        onClick={() => handleChoose('en')}
        aria-pressed={locale === 'en'}
        className={cn(
          'inline-flex min-h-9 min-w-9 items-center justify-center rounded px-2 font-mono transition-colors duration-150',
          locale === 'en'
            ? 'bg-[var(--core-teal)] text-white dark:text-[#0f1216]'
            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]',
        )}
      >
        EN
      </button>
    </div>
  );
}
