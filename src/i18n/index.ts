import { invoke } from '@tauri-apps/api/core';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { enUS } from './locales/en-US';
import { ptBR, type TranslationSchema } from './locales/pt-BR';

export const SUPPORTED_LOCALES = ['pt-BR', 'en-US'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_STORAGE_KEY = 'exilehud_locale';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: TranslationSchema;
    };
  }
}

export function normalizeLocale(value: string | null | undefined): SupportedLocale {
  if (!value) return 'pt-BR';
  const lower = value.toLowerCase();
  if (lower.startsWith('en')) return 'en-US';
  return 'pt-BR';
}

export function detectInitialLocale(): SupportedLocale {
  if (typeof window !== 'undefined') {
    const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    if (saved === 'pt-BR' || saved === 'en-US') {
      return saved;
    }
    if (window.navigator?.language) {
      return normalizeLocale(window.navigator.language);
    }
  }
  return 'pt-BR';
}

function applyDocumentLocale(locale: SupportedLocale): void {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale;
  }
}

function syncBackendLocale(locale: SupportedLocale): void {
  if (typeof window !== 'undefined') {
    invoke('set_locale', { locale }).catch(() => {});
  }
}

const initialLocale = detectInitialLocale();
applyDocumentLocale(initialLocale);
syncBackendLocale(initialLocale);

void i18n.use(initReactI18next).init({
  resources: {
    'pt-BR': { translation: ptBR },
    'en-US': { translation: enUS },
  },
  lng: initialLocale,
  fallbackLng: 'pt-BR',
  interpolation: {
    escapeValue: false,
  },
});

export function getActiveLocale(): SupportedLocale {
  return normalizeLocale(i18n.resolvedLanguage ?? i18n.language);
}

export async function setAppLocale(locale: SupportedLocale): Promise<void> {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  }
  applyDocumentLocale(locale);
  syncBackendLocale(locale);
  await i18n.changeLanguage(locale);
}

export default i18n;
