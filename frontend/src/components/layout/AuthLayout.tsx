import type { ReactNode } from 'react';
import { useTheme } from '@/features/theme/ThemeContext';
import { useI18n } from '@/features/i18n/I18nContext';
import { MoonIcon, SunIcon } from '@/components/ui/icons';
import { InternalBoundaryBanner } from '@/components/ui/alert';
import { LanguageSwitcher } from '@/components/ui/language-switcher';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
}

export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { t } = useI18n();

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <header className="flex h-16 items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-8">
        <div className="flex items-center gap-2.5">
          <span className="text-base font-bold tracking-tight">SHIPFLOW</span>
          <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--core-teal)]">
            SF-INTERNAL
          </span>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <button
            type="button"
            onClick={() => toggleTheme()}
            aria-label={resolvedTheme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
          >
            {resolvedTheme === 'dark' ? (
              <SunIcon className="h-5 w-5" />
            ) : (
              <MoonIcon className="h-5 w-5" />
            )}
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:py-12">
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">{subtitle}</p>
          </div>

          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6">
            {children}
          </div>

          <InternalBoundaryBanner />
        </div>
      </main>
    </div>
  );
}
