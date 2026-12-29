import { parseBusinessTimestamp } from '@/lib/format/businessTime';

type Translate = (key: string, params?: Record<string, string | number>) => string;

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

const dateLocale = (locale: string) => (locale === 'tr' ? 'tr-TR' : 'en-US');

export function notificationDateTime(timestamp: string, locale: string) {
  return parseBusinessTimestamp(timestamp).toLocaleString(dateLocale(locale));
}

/** Relative age during the first week, then the date. */
export function timeAgo(timestamp: string, locale: string, t: Translate, now = Date.now()) {
  const time = parseBusinessTimestamp(timestamp);
  if (!Number.isFinite(time.getTime())) return t('notificationBell.unknownTime');
  const seconds = Math.floor((now - time.getTime()) / 1000);

  if (seconds < MINUTE) return t('notificationBell.justNow');
  if (seconds < HOUR) return t('notificationBell.minutesAgo', { count: Math.floor(seconds / MINUTE) });
  if (seconds < DAY) return t('notificationBell.hoursAgo', { count: Math.floor(seconds / HOUR) });
  if (seconds < WEEK) return t('notificationBell.daysAgo', { count: Math.floor(seconds / DAY) });
  return time.toLocaleDateString(dateLocale(locale));
}
