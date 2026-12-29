import { getDateLocale } from '../lib/format/localeFormatting';
import { setCookie as setPreferenceCookie } from '../lib/browser/cookies';
import React from 'react';
import {
  getT,
  isEnglishLocale,
  isLocaleLoaded,
  isTurkishLocale,
  loadLocale,
  Locale,
  normalizeLocale,
  pickLocale,
} from '../i18n';

interface LanguageContextValue {
  locale: Locale;
  dateLocale: string;
  isTr: boolean;
  isEn: boolean;
  setLocale: (l: Locale) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  pick: <T>(trValue: T, enValue: T) => T;
}

const LanguageContext = React.createContext<LanguageContextValue | undefined>(undefined);

// Cookie utility functions
const LANGUAGE_COOKIE_NAME = 'preferredLanguage';

const getCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const nameEQ = name + '=';
  const cookies = document.cookie.split(';');
  for (let cookie of cookies) {
    cookie = cookie.trim();
    if (cookie.indexOf(nameEQ) === 0) {
      return cookie.substring(nameEQ.length);
    }
  }
  return null;
};

export const LanguageProvider: React.FC<{ initialLocale?: Locale; children: React.ReactNode }> = ({
  initialLocale = 'en',
  children,
}) => {
  // Initialize locale from cookie or prop
  const [locale, setLocaleState] = React.useState<Locale>(() => {
    const savedLocale = getCookie(LANGUAGE_COOKIE_NAME);
    return (savedLocale as Locale) || initialLocale;
  });

  React.useLayoutEffect(() => {
    document.documentElement.lang = isTurkishLocale(locale) ? 'tr' : 'en';
  }, [locale]);

  // Update locale and save to cookie. Dictionaries are lazy chunks: switch synchronously when the
  // target is already loaded, otherwise keep the current language until it arrives.
  const setLocale = (newLocale: Locale) => {
    try {
      setPreferenceCookie(LANGUAGE_COOKIE_NAME, newLocale);
    } catch {
      /* Keep the requested language in memory if browser storage is blocked. */
    }
    if (isLocaleLoaded(newLocale)) {
      setLocaleState(newLocale);
      return;
    }
    loadLocale(newLocale).then(
      () => setLocaleState(newLocale),
      () => {
        /* Stay on the loaded language if the chunk fails. */
      },
    );
  };

  const t = React.useMemo(() => getT(locale), [locale]);
  const dateLocale = React.useMemo(() => getDateLocale(locale), [locale]);
  const isTr = React.useMemo(() => isTurkishLocale(locale), [locale]);
  const isEn = React.useMemo(() => isEnglishLocale(locale), [locale]);
  const pick = React.useCallback(<T,>(trValue: T, enValue: T) => pickLocale(locale, trValue, enValue), [locale]);
  const value = React.useMemo(
    () => ({ locale, dateLocale, isTr, isEn, setLocale, t, pick }),
    [dateLocale, isEn, isTr, locale, pick, t],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

// The language the provider will start with; used to load its dictionary before the first render.
export function getInitialLocale(fallback: Locale = 'en'): Locale {
  return normalizeLocale(getCookie(LANGUAGE_COOKIE_NAME) || fallback);
}

export function useI18n() {
  const ctx = React.useContext(LanguageContext);
  if (!ctx) throw new Error('useI18n must be used within LanguageProvider');
  return ctx;
}
