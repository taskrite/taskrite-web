import { getT } from '@/i18n';

type Locale = 'tr' | 'en';

const NO_VALUE = '—';
const languageTag = (locale: Locale) => (locale === 'tr' ? 'tr-TR' : 'en-US');

export function formatNumber(value: number | null | undefined, locale: Locale) {
  if (value === null || value === undefined || !Number.isFinite(value)) return NO_VALUE;
  return new Intl.NumberFormat(languageTag(locale)).format(value);
}

export function formatPercent(value: number, locale: Locale) {
  const rounded = Math.round(value);
  return locale === 'tr' ? `%${rounded}` : `${rounded}%`;
}

/** Minutes below two hours, hours with one decimal from there on. */
export function formatDuration(minutes: number | null | undefined, locale: Locale) {
  const t = getT(locale);
  if (minutes === null || minutes === undefined || !Number.isFinite(minutes)) return NO_VALUE;
  if (minutes < 120) return t('dashboardEnterprise.kpi.minutes', { value: Math.round(minutes) });
  return t('dashboardEnterprise.kpi.hours', {
    value: new Intl.NumberFormat(languageTag(locale), { maximumFractionDigits: 1 }).format(minutes / 60),
  });
}
