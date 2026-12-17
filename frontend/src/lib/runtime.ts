import { translations, type Locale } from '@/features/i18n/translations';

export function isTauriDesktop(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function getRuntimeLabel(locale: Locale = 'en'): string {
  return isTauriDesktop()
    ? translations[locale].common.runtimeDesktop
    : translations[locale].common.runtimeWeb;
}
