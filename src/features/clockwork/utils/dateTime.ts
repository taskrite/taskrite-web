export function formatPickerDate(date: Date | null) {
  if (!date) return '';
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Local calendar day as yyyy-MM-dd; today unless another moment is given. */
export function getTodayLocalDate(date = new Date()) {
  return formatPickerDate(date);
}

export function parsePickerDate(value?: string | null) {
  if (!value) return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function extractDateOnly(value?: string | Date | null) {
  if (!value) return '';
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      return `${match[1]}-${match[2]}-${match[3]}`;
    }

    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? '' : formatPickerDate(parsed);
  }

  return formatPickerDate(value);
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function startOfLocaleWeek(date: Date, locale?: string | null) {
  const next = startOfDay(date);
  const startsOnMonday = locale?.toLowerCase().startsWith('tr') || locale?.toLowerCase().startsWith('en-gb');
  const day = next.getDay();
  const offset = startsOnMonday ? (day + 6) % 7 : day;
  next.setDate(next.getDate() - offset);
  return next;
}

export function endOfLocaleWeek(date: Date, locale?: string | null) {
  const next = startOfLocaleWeek(date, locale);
  next.setDate(next.getDate() + 6);
  next.setHours(23, 59, 59, 999);
  return next;
}

/** Day label of a worklog. It names a day, so it is the same in every time zone. */
export function formatWorkDate(
  value: string | Date,
  localeCode: string | undefined,
  options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' },
) {
  return new Date(`${extractDateOnly(value)}T00:00:00Z`).toLocaleDateString(localeCode, {
    ...options,
    timeZone: 'UTC',
  });
}

export function calculateHours(startTime: string, endTime: string) {
  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);
  const startTotalMins = startH * 60 + startM;
  const endTotalMins = endH * 60 + endM;
  return (endTotalMins - startTotalMins) / 60;
}

export function formatElapsedTimer(startedAt: string, now: number) {
  const startedMs = new Date(startedAt).getTime();
  if (Number.isNaN(startedMs)) return '00:00:00';

  const totalSeconds = Math.max(0, Math.floor((now - startedMs) / 1000));
  const hours = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const minutes = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const seconds = String(totalSeconds % 60).padStart(2, '0');
  return `${hours}:${minutes}:${seconds}`;
}

export function formatTime(hours: number) {
  return formatDurationFromHours(hours);
}

export function formatDurationFromHours(hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) return '0m';
  const totalSeconds = Math.max(1, Math.round(hours * 3600));
  return formatDurationFromSeconds(totalSeconds);
}

export function formatDurationFromSeconds(totalSecondsInput: number) {
  if (!Number.isFinite(totalSecondsInput) || totalSecondsInput <= 0) return '0s';
  const totalSeconds = Math.max(1, Math.round(totalSecondsInput));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 && hours === 0) parts.push(`${seconds}s`);
  return parts.length > 0 ? parts.join(' ') : '0s';
}
