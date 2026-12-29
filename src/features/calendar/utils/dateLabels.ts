import { parseISO } from 'date-fns';
import type { CalendarViewMode } from '../types';
import { getDateRange, getWeekDays } from './calendarHelpers';
import type { CalendarCopy } from './copy';

/** The value in the language of the calendar; empty when it is not a date. */
export function formatCalendarDate(value: Date | string, copy: CalendarCopy, options: Intl.DateTimeFormatOptions) {
  const date = value instanceof Date ? value : parseISO(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(copy.localeCode, options).format(date);
}

export function formatCalendarTime(value: Date | string, copy: CalendarCopy) {
  return formatCalendarDate(value, copy, { hour: '2-digit', minute: '2-digit' });
}

export function formatCalendarDateTime(value: string | null | undefined, copy: CalendarCopy) {
  if (!value) return '-';
  return formatCalendarDate(value, copy, {
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/** Heading of the period on screen, e.g. "12 Oct - 18 Oct 2026" or "October 2026". */
export function formatCalendarRangeLabel(anchorDate: Date, viewMode: CalendarViewMode, copy: CalendarCopy) {
  const span = (start: Date, end: Date) =>
    `${formatCalendarDate(start, copy, { day: 'numeric', month: 'short' })} - ${formatCalendarDate(end, copy, { day: 'numeric', month: 'short', year: 'numeric' })}`;

  switch (viewMode) {
    case 'week': {
      const days = getWeekDays(anchorDate);
      return span(days[0], days[6]);
    }
    case 'agenda':
      return span(anchorDate, getDateRange(anchorDate, viewMode).end);
    case 'day':
      return formatCalendarDate(anchorDate, copy, { day: 'numeric', month: 'long', weekday: 'long', year: 'numeric' });
    default:
      return formatCalendarDate(anchorDate, copy, { month: 'long', year: 'numeric' });
  }
}
