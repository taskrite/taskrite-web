import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfDay,
  endOfWeek,
  format,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from 'date-fns';
import type { CalendarAgendaItem, CalendarEventSummary, CalendarTaskItem, CalendarViewMode } from '../types';

export function getDateRange(anchorDate: Date, viewMode: CalendarViewMode) {
  if (viewMode === 'week') {
    return {
      start: startOfWeek(anchorDate, { weekStartsOn: 1 }),
      end: endOfDay(addDays(startOfWeek(anchorDate, { weekStartsOn: 1 }), 6)),
    };
  }

  if (viewMode === 'day') {
    return {
      start: startOfDay(anchorDate),
      end: endOfDay(anchorDate),
    };
  }

  if (viewMode === 'agenda') {
    // Whole days: starting at "now" dropped everything earlier today (e.g. a task due today at 00:00).
    return {
      start: startOfDay(anchorDate),
      end: endOfDay(addDays(anchorDate, 14)),
    };
  }

  return {
    start: startOfWeek(startOfMonth(anchorDate), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(anchorDate), { weekStartsOn: 1 }),
  };
}

export function moveAnchorDate(anchorDate: Date, direction: 'prev' | 'next', viewMode: CalendarViewMode) {
  if (viewMode === 'week') {
    return direction === 'next' ? addWeeks(anchorDate, 1) : subWeeks(anchorDate, 1);
  }

  if (viewMode === 'day') {
    return direction === 'next' ? addDays(anchorDate, 1) : addDays(anchorDate, -1);
  }

  if (viewMode === 'agenda') {
    return direction === 'next' ? addDays(anchorDate, 14) : addDays(anchorDate, -14);
  }

  return direction === 'next' ? addMonths(anchorDate, 1) : subMonths(anchorDate, 1);
}

export function getMonthGridDays(anchorDate: Date) {
  const range = getDateRange(anchorDate, 'month');
  return eachDayOfInterval({ start: range.start, end: range.end });
}

export function getWeekDays(anchorDate: Date) {
  const start = startOfWeek(anchorDate, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

/** The days a view draws. The agenda has no day columns; it only starts at the anchor. */
export function getVisibleDays(anchorDate: Date, viewMode: CalendarViewMode) {
  if (viewMode === 'month') return getMonthGridDays(anchorDate);
  if (viewMode === 'week') return getWeekDays(anchorDate);
  return [anchorDate];
}

/** Agenda entries built from loaded events and tasks, used when the agenda endpoint gave nothing. */
export function normalizeAgendaItems(events: CalendarEventSummary[], tasks: CalendarTaskItem[]) {
  const eventItems: CalendarAgendaItem[] = events.map(item => ({
    source: 'event',
    id: item.id,
    relatedTaskId: item.relatedTaskId,
    title: item.title,
    description: item.description ?? '',
    startDateTime: item.startDateTime,
    endDateTime: item.endDateTime,
    allDay: item.allDay,
    type: item.eventType,
    priority: item.priority,
    status: item.status,
    color: item.color,
    isTaskBacked: item.isTaskBacked,
  }));

  const taskItems: CalendarAgendaItem[] = tasks
    .filter(item => item.dueDate)
    .map(item => ({
      source: 'task',
      id: item.id,
      relatedTaskId: item.id,
      title: item.title,
      description: item.description ?? '',
      startDateTime: item.dueDate ?? '',
      endDateTime: item.dueDate ?? '',
      allDay: true,
      type: 'Task',
      priority: item.priority,
      status: item.status,
      color: null,
      isTaskBacked: true,
    }));

  return [...eventItems, ...taskItems].sort(
    (left, right) => +parseISO(left.startDateTime) - +parseISO(right.startDateTime),
  );
}

export function toLocalDateTimeInput(value?: string | null) {
  if (!value) return '';
  const date = parseISO(value);
  return format(date, "yyyy-MM-dd'T'HH:mm");
}

const EVENT_TYPE_COLORS: Record<string, string> = {
  meeting: 'bg-blue-500',
  focus: 'bg-emerald-500',
  deadline: 'bg-amber-500',
  reminder: 'bg-cyan-500',
  task: 'bg-violet-500',
  support: 'bg-rose-500',
};

export function eventTypeColor(type: string) {
  return EVENT_TYPE_COLORS[type.toLowerCase()] ?? 'bg-slate-500';
}
