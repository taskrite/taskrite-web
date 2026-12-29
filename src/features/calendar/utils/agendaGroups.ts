import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import type { CalendarAgendaItem } from '../types';
import type { CalendarCopy } from './copy';
import { formatCalendarDate } from './dateLabels';

export type AgendaGroup = { key: string; label: string; items: CalendarAgendaItem[] };

/** "Today · Tuesday, 24 November" / "Tomorrow · …" / plain date further out. */
function agendaDayLabel(date: Date, copy: CalendarCopy) {
  const full = formatCalendarDate(date, copy, { day: 'numeric', month: 'long', weekday: 'long' });
  const daysAhead = differenceInCalendarDays(date, new Date());
  if (daysAhead === 0) return `${copy.today} · ${full}`;
  if (daysAhead === 1) return `${copy.tomorrow} · ${full}`;
  return full;
}

/** Agenda items in chronological order, one group per start day; items without a valid date share one group. */
export function groupAgendaItems(items: CalendarAgendaItem[], copy: CalendarCopy): AgendaGroup[] {
  const groups = new Map<string, AgendaGroup>();
  [...items]
    .sort((a, b) => Date.parse(a.startDateTime) - Date.parse(b.startDateTime))
    .forEach(item => {
      const date = parseISO(item.startDateTime);
      const scheduled = !Number.isNaN(date.getTime());
      const key = scheduled ? format(date, 'yyyy-MM-dd') : 'unscheduled';
      const group = groups.get(key) ?? {
        key,
        label: scheduled ? agendaDayLabel(date, copy) : copy.noDueDate,
        items: [],
      };
      group.items.push(item);
      groups.set(key, group);
    });
  return Array.from(groups.values());
}
