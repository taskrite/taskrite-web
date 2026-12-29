export type Locale = 'en' | 'tr';

// Each dictionary is ~300 KB, so they are separate chunks: the entry bundle only waits for the active one.
const loaders: Record<Locale, () => Promise<{ default: unknown }>> = {
  en: () => import('./locales/en'),
  tr: () => import('./locales/tr'),
};
const locales: Partial<Record<Locale, unknown>> = {};
const pending: Partial<Record<Locale, Promise<void>>> = {};

export function isLocaleLoaded(locale: Locale | string | null | undefined): boolean {
  return locales[normalizeLocale(locale)] !== undefined;
}

export function registerLocale(locale: Locale, dictionary: unknown): void {
  locales[locale] = dictionary;
}

export function loadLocale(locale: Locale | string | null | undefined): Promise<void> {
  const key = normalizeLocale(locale);
  if (locales[key]) return Promise.resolve();
  pending[key] ??= loaders[key]()
    .then(module => registerLocale(key, module.default))
    .catch(error => {
      delete pending[key];
      throw error;
    });
  return pending[key]!;
}

export function normalizeLocale(locale: Locale | string | null | undefined): Locale {
  return (locale && locale in loaders ? locale : 'en') as Locale;
}

/** "tr" or "en" from a Turkish flag; keeps locale-code choices out of components. */
export function localeFor(isTurkish: boolean): Locale {
  return isTurkish ? 'tr' : 'en';
}

export function isTurkishLocale(locale: Locale) {
  return locale === 'tr';
}

export function isEnglishLocale(locale: Locale) {
  return locale === 'en';
}

// Accepts any locale string (callers pass raw user/browser values); only "tr" maps to Turkish formatting.
export function getDateLocale(locale: Locale | (string & {}) | null | undefined) {
  return locale === 'tr' ? 'tr-TR' : 'en-US';
}

export function pickLocale<T>(locale: Locale, trValue: T, enValue: T) {
  return isTurkishLocale(locale) ? trValue : enValue;
}

function get(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((o, k) => {
    const next = o && typeof o === 'object' ? (o as Record<string, unknown>)[k] : undefined;
    return next != null ? next : undefined;
  }, obj);
}

export function getT(locale: Locale) {
  // Looked up per call so a dictionary that finishes loading later is used immediately.
  const active = normalizeLocale(locale);
  return function t<K extends string>(key: K, params?: Record<string, string | number>): string {
    const val = get(locales[active], key) ?? get(locales.en, key);
    if (typeof val !== 'string') {
      return key; // fallback to key if missing
    }
    if (!params) return val;
    return val.replace(/\{(.*?)\}/g, (_, p) => String(params[p] ?? `{${p}}`));
  };
}

export function translate(
  locale: Locale | string | null | undefined,
  key: string,
  params?: Record<string, string | number>,
): string {
  return getT(normalizeLocale(locale))(key, params);
}

/** For code that only knows "is the UI Turkish?" (e.g. helpers that receive a `tr` flag instead of a locale). */
export function translateFor(turkish: boolean, key: string, params?: Record<string, string | number>): string {
  return translate(turkish ? 'tr' : 'en', key, params);
}

export function getNextLocale(locale: Locale | string): Locale {
  const keys = Object.keys(loaders) as Locale[];
  const currentIndex = keys.indexOf(locale as Locale);
  return keys[(currentIndex + 1) % keys.length] ?? 'en';
}
