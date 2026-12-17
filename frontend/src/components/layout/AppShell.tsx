import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getNavGroups } from './navigation';
import { useAuth } from '@/features/auth/AuthContext';
import { useTheme } from '@/features/theme/ThemeContext';
import { useI18n } from '@/features/i18n/I18nContext';
import {
  fetchSettingsRequest,
  updateSettingsRequest,
  type UserSettings,
} from '@/features/settings/settings-api';
import type { Locale } from '@/features/i18n/translations';
import {
  CollapseRailIcon,
  LogOutIcon,
  MenuIcon,
  MoonIcon,
  SunIcon,
} from '@/components/ui/icons';
import { Button } from '@/components/ui/button';
import { Sheet } from '@/components/ui/sheet';
import { LanguageSwitcher } from '@/components/ui/language-switcher';
import { cn } from '@/lib/utils';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'OP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function SidebarNavList({
  collapsed,
  onNavigate,
}: {
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useI18n();
  const navGroups = getNavGroups(t);

  return (
    <nav aria-label={t.nav.primaryAria} className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
      {navGroups.map((group) => (
        <div key={group.title} className="space-y-1">
          {!collapsed ? (
            <p className="px-3 pb-1 text-xs font-semibold text-[var(--text-rail-label)]">
              {group.title}
            </p>
          ) : (
            <div className="mx-auto my-2 h-px w-6 bg-white/15" aria-hidden="true" />
          )}
          <ul className="space-y-0.5">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.to === '/' || item.to === '/shipments'}
                    onClick={onNavigate}
                    aria-label={
                      item.phaseBadge
                        ? `${item.label} (${item.phaseBadge}, ${t.nav.comingSoonSuffix})`
                        : item.label
                    }
                    title={
                      collapsed
                        ? item.phaseBadge
                          ? `${item.label} (${item.phaseBadge})`
                          : item.label
                        : undefined
                    }
                    className={({ isActive }) =>
                      cn(
                        'group relative flex min-h-11 items-center gap-3 rounded-md px-3 text-sm transition-colors duration-150',
                        collapsed && 'justify-center px-0',
                        isActive
                          ? 'bg-[var(--bg-rail-active)] font-semibold text-[var(--text-rail)]'
                          : 'font-medium text-[var(--text-rail-muted)] hover:bg-white/8 hover:text-[var(--text-rail)]',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive ? (
                          <span
                            className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[var(--accent-marker)]"
                            aria-hidden="true"
                          />
                        ) : null}
                        <Icon className="h-5 w-5 shrink-0" />
                        {!collapsed ? (
                          <span className="flex min-w-0 flex-1 items-center justify-between gap-2">
                            <span className="truncate">{item.label}</span>
                            {item.phaseBadge ? (
                              <span className="shrink-0 rounded border border-white/15 bg-white/6 px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-rail-muted)]">
                                {item.phaseBadge}
                              </span>
                            ) : null}
                          </span>
                        ) : null}
                      </>
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { resolvedTheme, setTheme, toggleTheme } = useTheme();
  const { setLocale, t } = useI18n();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const hydratedUserIdRef = useRef<number | null>(null);

  const settingsQuery = useQuery({
    queryKey: ['settings'],
    queryFn: async () => (await fetchSettingsRequest()).data.settings,
    enabled: Boolean(user),
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!user || !settingsQuery.data) {
      return;
    }
    if (hydratedUserIdRef.current === user.id) {
      return;
    }
    hydratedUserIdRef.current = user.id;

    const remote = settingsQuery.data;
    if (remote.theme === 'light' || remote.theme === 'dark' || remote.theme === 'system') {
      setTheme(remote.theme);
    }
    if (remote.locale === 'id' || remote.locale === 'en') {
      setLocale(remote.locale);
    }
  }, [user, settingsQuery.data, setTheme, setLocale]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const syncSettingsInBackground = useCallback(
    (patch: Partial<UserSettings>) => {
      updateSettingsRequest(patch)
        .then((response) => {
          queryClient.setQueryData(['settings'], response.data.settings);
        })
        .catch(() => {
          // Keep local preference active even if background sync fails.
        });
    },
    [queryClient],
  );

  const handleToggleTheme = () => {
    const next = toggleTheme();
    syncSettingsInBackground({ theme: next });
  };

  const handleSelectLocale = (nextLocale: Locale) => {
    syncSettingsInBackground({ locale: nextLocale });
  };

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      hydratedUserIdRef.current = null;
      navigate('/login', { replace: true });
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-[var(--bg-surface)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-[var(--text-primary)]"
      >
        {t.common.skipToMain}
      </a>

      <aside
        className={cn(
          'hidden shrink-0 flex-col border-r border-white/10 bg-[var(--bg-rail)] text-[var(--text-rail)] transition-[width] duration-150 lg:flex',
          collapsed ? 'w-[68px]' : 'w-64',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-white/10 px-3',
            collapsed ? 'justify-center' : 'justify-between',
          )}
        >
          {!collapsed ? (
            <div className="min-w-0">
              <p className="truncate text-base font-bold tracking-tight text-[var(--text-rail)]">
                SHIPFLOW
              </p>
              <p className="font-mono text-[11px] text-[var(--text-rail-muted)]">SF-INTERNAL</p>
            </div>
          ) : (
            <span className="font-mono text-sm font-bold text-[var(--text-rail)]" aria-label="SHIPFLOW">
              SF
            </span>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
            title={collapsed ? t.nav.expandSidebar : t.nav.collapseSidebar}
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-[var(--text-rail-muted)] hover:bg-white/10 hover:text-[var(--text-rail)]"
          >
            <CollapseRailIcon className="h-5 w-5" />
          </button>
        </div>

        <SidebarNavList collapsed={collapsed} />

        {!collapsed ? (
          <div className="border-t border-white/10 px-4 py-3 text-xs text-[var(--text-rail-muted)]">
            {t.nav.railFooter}
          </div>
        ) : null}
      </aside>

      <Sheet open={mobileOpen} onClose={closeMobile} title={t.nav.mobileTitle}>
        <SidebarNavList collapsed={false} onNavigate={closeMobile} />
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-expanded={mobileOpen}
              aria-label={t.nav.openNavAria}
              className="inline-flex min-h-11 items-center gap-2 rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] px-3 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] lg:hidden"
            >
              <MenuIcon className="h-5 w-5" />
              <span>{t.nav.menuButton}</span>
            </button>

            <div className="hidden items-center gap-2.5 sm:flex">
              <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--core-teal)]">
                SF-INTERNAL
              </span>
              <span className="truncate text-sm text-[var(--text-secondary)]">
                {t.nav.headerTagline}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <LanguageSwitcher onSelectLocale={handleSelectLocale} />

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={resolvedTheme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
              title={resolvedTheme === 'dark' ? t.nav.switchToLight : t.nav.switchToDark}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border border-[var(--border-control)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
            >
              {resolvedTheme === 'dark' ? (
                <SunIcon className="h-5 w-5" />
              ) : (
                <MoonIcon className="h-5 w-5" />
              )}
            </button>

            {user ? (
              <div className="hidden items-center gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-2.5 py-1.5 md:flex">
                <span
                  aria-hidden="true"
                  className="inline-flex h-7 w-7 items-center justify-center rounded bg-[var(--core-teal)] font-mono text-xs font-semibold text-white dark:text-[#0f1216]"
                >
                  {getInitials(user.name)}
                </span>
                <div className="max-w-[160px] leading-tight">
                  <p className="truncate text-xs font-semibold text-[var(--text-primary)]">
                    {user.name}
                  </p>
                  <p className="truncate text-[11px] text-[var(--text-secondary)]">{user.email}</p>
                </div>
              </div>
            ) : null}

            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              isLoading={signingOut}
              aria-label={t.nav.signOut}
            >
              <LogOutIcon className="h-4 w-4" />
              <span className="hidden sm:inline">{t.nav.signOut}</span>
            </Button>
          </div>
        </header>

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>

        <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-xs text-[var(--text-secondary)] sm:px-6">
          {t.nav.appFooter}
        </footer>
      </div>
    </div>
  );
}
