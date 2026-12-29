import type { TimeEntry, WorkPeriod } from '../types';
import { extractDateOnly, formatPickerDate } from './dateTime';

const DAY_MS = 86_400_000;

/** Whole days since the epoch of the date's calendar day; unlike a timestamp it ignores the hour and clock changes. */
const dayNumber = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;

export function weekDaysFrom(weekStart: Date) {
  return Array.from({ length: 7 }, (_, index) => {
    const day = new Date(weekStart);
    day.setDate(weekStart.getDate() + index);
    return day;
  });
}

/** The period just before the given one, for "previous period" comparisons. */
export function previousPeriod({ start, end }: WorkPeriod): WorkPeriod {
  const length = Math.max(1, dayNumber(end) - dayNumber(start) + 1);
  const previousEnd = new Date(start.getFullYear(), start.getMonth(), start.getDate() - 1);
  const previousStart = new Date(
    previousEnd.getFullYear(),
    previousEnd.getMonth(),
    previousEnd.getDate() - (length - 1),
  );
  return { start: previousStart, end: previousEnd };
}

export function timeEntriesQuery(productId: number, period: WorkPeriod, userId: number | null) {
  const params = new URLSearchParams({
    productId: String(productId),
    startDate: formatPickerDate(period.start),
    endDate: formatPickerDate(period.end),
  });
  if (userId) params.set('userId', String(userId));
  return params;
}

/** The server sends a timestamp; a worklog belongs to a calendar day. */
export function withDateOnly(entries: TimeEntry[]): TimeEntry[] {
  return entries.map(entry => ({ ...entry, date: extractDateOnly(entry.date) }));
}
