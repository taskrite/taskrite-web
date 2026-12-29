import { formatCalendarDay } from '@/lib/format/businessTime';

/** Day and month of a due date or sprint date; a dash when there is no valid date. */
export function formatShortDate(value: string | null | undefined, locale: 'tr' | 'en') {
  return formatCalendarDay(value, locale === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' });
}
