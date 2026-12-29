import type { getT } from '@/i18n';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';

export type Translate = ReturnType<typeof getT>;

const NO_VALUE = '—';
const KNOWN_STATUSES = [
  'active',
  'inactive',
  'trialing',
  'canceled',
  'past_due',
  'unpaid',
  'paused',
  'paid',
  'pending',
  'failed',
  'refunded',
];

export function billingText(t: Translate, key: string, params?: Record<string, string | number>) {
  return t(`billingSubscription.${key}`, params);
}

export function formatNumber(value: number, locale: string) {
  return new Intl.NumberFormat(locale).format(value);
}

/** Amount with its currency code; a dash when either is missing or the currency is not valid. */
export function formatMoney(value: number | undefined, currency: string | undefined, locale: string) {
  if (value == null || !currency) return NO_VALUE;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      currencyDisplay: 'code',
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return NO_VALUE;
  }
}

export function formatPaymentDate(value: string | undefined, locale: string) {
  const date = value ? parseBusinessTimestamp(value) : null;
  if (!date || Number.isNaN(date.getTime())) return NO_VALUE;
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date);
}

export function billingPeriodLabel(value: string | undefined, t: Translate) {
  const period = value?.toLowerCase();
  if (period === 'monthly') return billingText(t, 'monthly');
  if (period === 'yearly' || period === 'annual') return billingText(t, 'yearly');
  return value || '';
}

/** Statuses this version does not know are shown as the server sent them. */
export function billingStatusLabel(value: string | undefined, t: Translate) {
  if (!value) return NO_VALUE;
  const status = value.toLowerCase();
  return KNOWN_STATUSES.includes(status) ? billingText(t, status) : value;
}
