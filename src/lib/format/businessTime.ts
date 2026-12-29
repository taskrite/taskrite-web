/** A stored timestamp without an offset is on the clock of UTC+03:00; an explicit offset is authoritative. */
export function parseBusinessTimestamp(value: string | Date | number): Date {
  if (value instanceof Date) return new Date(value.getTime());
  if (typeof value === 'number') return new Date(value);
  if (typeof value !== 'string') return new Date(NaN);
  const normalized = value.trim().replace(/^(\d{4}-\d{2}-\d{2})\s+/, '$1T');
  const naive = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,7})?)?$/.test(normalized);
  return new Date(naive ? `${normalized}+03:00` : normalized);
}

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** The calendar day of a moment on the user's device, as `YYYY-MM-DD`. For due dates use `calendarDay`. */
export function localDayKey(value: string | Date): string {
  const date = parseBusinessTimestamp(value);
  if (!Number.isFinite(date.getTime())) return '';
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

/** The day of a calendar date such as a due date. It names a day, not a moment, so it is the same everywhere. */
export function calendarDay(value: string | null | undefined): string {
  return value?.trim().match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? '';
}

/** A calendar date in the user's language; a dash when there is no valid one. */
export function formatCalendarDay(
  value: string | null | undefined,
  language: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
): string {
  const date = new Date(`${calendarDay(value)}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return '—';
  return new Intl.DateTimeFormat(language, { ...options, timeZone: 'UTC' }).format(date);
}

/** The day of a value that is either a moment or a bare calendar date; the value itself when it is neither. */
export function formatDay(
  value: string,
  language: string,
  options: Intl.DateTimeFormatOptions = { dateStyle: 'medium' },
) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatCalendarDay(value, language, options);
  const date = parseBusinessTimestamp(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(language, options).format(date) : value;
}

/** Display a stored timestamp in the user's device zone and UI language. */
export function formatBusinessDateTime(value: string | Date | number, locale: string, timeZone?: string): string {
  const date = parseBusinessTimestamp(value);
  if (!Number.isFinite(date.getTime())) return '—';
  const isTr = locale.toLowerCase().startsWith('tr');
  const formatter = new Intl.DateTimeFormat(isTr ? 'tr-TR' : 'en-US', {
    ...(timeZone ? { timeZone } : {}),
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    ...(isTr ? { hour12: false } : {}),
  });
  if (!isTr) return formatter.format(date);
  const parts = formatter.formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(item => item.type === type)?.value;
  return `${part('day')}.${part('month')}.${part('year')} ${part('hour')}:${part('minute')}`;
}
