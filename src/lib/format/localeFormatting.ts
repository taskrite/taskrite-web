import { getDateLocale } from '@/i18n';
import { tr as dateFnsTr } from 'date-fns/locale/tr';

export { getDateLocale };

export function getSortLocale(locale: string | null | undefined) {
  return getDateLocale(locale).slice(0, 2);
}

export function getDatePickerLocale(locale: string | null | undefined) {
  return getSortLocale(locale).startsWith('tr') ? dateFnsTr : undefined;
}

export function getDatePickerFormat(locale: string | null | undefined) {
  return getSortLocale(locale).startsWith('tr') ? 'dd/MM/yyyy' : 'MM/dd/yyyy';
}

export function toLocaleUpper(value: string, locale: string | null | undefined) {
  return value.toLocaleUpperCase(getDateLocale(locale));
}

/** Folds case for a search in names of any language: I, İ, ı and i are the same letter. */
export function foldCase(value: string) {
  return value.replace(/[Iİı]/g, 'i').toLowerCase();
}

/** Whole-number percent in the reader's convention: "%33" in Turkish, "33%" in English. */
export function formatPercent(value: number, locale: string | null | undefined) {
  if (!Number.isFinite(value)) return '-';
  return new Intl.NumberFormat(getSortLocale(locale), { style: 'percent', maximumFractionDigits: 0 }).format(
    Math.round(value) / 100,
  );
}
