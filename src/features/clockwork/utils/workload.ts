import { extractDateOnly, formatPickerDate, parsePickerDate } from './dateTime';
import type { TimeEntry } from '../types';

/** Working-day target used for "target" and "capacity" figures. There is no per-person capacity setting yet. */
export const DAILY_TARGET_HOURS = 8;

/** "7:45" style duration: hours and zero-padded minutes, as in the timesheet design. */
export function formatClock(hours: number) {
  if (!Number.isFinite(hours) || hours <= 0) return '0:00';
  const totalMinutes = Math.round(hours * 60);
  return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, '0')}`;
}

export function isWorkday(date: Date) {
  const day = date.getDay();
  return day !== 0 && day !== 6;
}

export function eachDay(start: Date, end: Date) {
  const days: Date[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (cursor.getTime() <= last.getTime() && days.length < 400) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

function countWorkdays(start: Date, end: Date) {
  return eachDay(start, end).filter(isWorkday).length;
}

export function targetHoursFor(start: Date, end: Date) {
  return countWorkdays(start, end) * DAILY_TARGET_HOURS;
}

/** A working day up to today with nothing logged: the timesheet marks it as missing. */
export function isMissingDay(dateKey: string, hours: number, todayKey: string) {
  if (hours > 0 || dateKey > todayKey) return false;
  const date = parsePickerDate(dateKey);
  return Boolean(date && isWorkday(date));
}

export type DayHours = { date: string; hours: number };

export function hoursByDay(entries: TimeEntry[], days: Date[]): DayHours[] {
  const totals = new Map(days.map(day => [formatPickerDate(day), 0]));
  entries.forEach(entry => {
    const key = extractDateOnly(entry.date);
    if (totals.has(key)) totals.set(key, (totals.get(key) ?? 0) + entry.hours);
  });
  return days.map(day => ({ date: formatPickerDate(day), hours: totals.get(formatPickerDate(day)) ?? 0 }));
}

/** Seven days per item, counted from the first day; each is dated by its first day. */
export function sumPerWeek(days: DayHours[]): DayHours[] {
  return days.reduce<DayHours[]>((weeks, day, index) => {
    if (index % 7 === 0) weeks.push({ date: day.date, hours: 0 });
    weeks[weeks.length - 1].hours += day.hours;
    return weeks;
  }, []);
}

export function percent(part: number, whole: number) {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

/** ISO-8601 week number of the week that contains the given day. */
export function isoWeekNumber(date: Date) {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = new Date(Date.UTC(day.getUTCFullYear(), 0, 1));
  return Math.ceil(((day.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}
