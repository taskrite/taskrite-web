import { parseBusinessTimestamp, localDayKey } from '@/lib/format/businessTime';
import { getDateLocale } from '@/lib/format/localeFormatting';

export type DayBucket = 'today' | 'yesterday' | 'week' | 'earlier';

const DAY_MS = 86_400_000;

/** Today / yesterday / this week / earlier, on the calendar of the device. */
export function dayBucket(value: string | undefined, now: Date = new Date()): DayBucket {
  if (!value) return 'earlier';
  const date = parseBusinessTimestamp(value);
  if (Number.isNaN(date.getTime())) return 'earlier';
  const key = localDayKey(date);
  if (key === localDayKey(now)) return 'today';
  if (key === localDayKey(new Date(now.getTime() - DAY_MS))) return 'yesterday';
  return now.getTime() - date.getTime() < 7 * DAY_MS ? 'week' : 'earlier';
}

const DAY_BUCKET_ORDER: DayBucket[] = ['today', 'yesterday', 'week', 'earlier'];
export const DAY_BUCKET_KEY: Record<DayBucket, string> = {
  today: 'chatPanels.groupToday',
  yesterday: 'chatPanels.groupYesterday',
  week: 'chatPanels.groupThisWeek',
  earlier: 'chatPanels.groupEarlier',
};

/** Groups items into ordered day buckets, keeping each bucket's original order. */
export function groupByDay<T>(items: T[], dateOf: (item: T) => string | undefined, now: Date = new Date()) {
  const groups = new Map<DayBucket, T[]>();
  for (const item of items) {
    const bucket = dayBucket(dateOf(item), now);
    groups.set(bucket, [...(groups.get(bucket) ?? []), item]);
  }
  return DAY_BUCKET_ORDER.filter(bucket => groups.has(bucket)).map(bucket => ({ bucket, items: groups.get(bucket)! }));
}

/** Hour and minute in the time zone of the device; without a language the browser's own convention is used. */
export const formatClockTime = (value: string | Date, language?: string) =>
  parseBusinessTimestamp(value).toLocaleTimeString(language, {
    hour: '2-digit',
    minute: '2-digit',
  });

/** Short time for today, otherwise day and month (and the year when it differs). */
export function compactStamp(value: string | undefined, locale: string, now: Date = new Date()): string {
  if (!value) return '';
  const date = parseBusinessTimestamp(value);
  if (Number.isNaN(date.getTime())) return '';
  const language = getDateLocale(locale);
  if (localDayKey(date) === localDayKey(now)) return formatClockTime(date, language);
  const sameYear = date.getFullYear() === now.getFullYear();
  return date.toLocaleDateString(language, {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  });
}
