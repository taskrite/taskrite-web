import React from 'react';
import ChevronLeft from '@/components/icons/material/ChevronLeft';
import ChevronRight from '@/components/icons/material/ChevronRight';
import {
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import type { CalendarEventSummary, CalendarTaskItem } from '../types';
import { codeLabel, type CalendarCopy } from '../utils/copy';
import type { CalendarSourceKey, CalendarSources } from '../utils/plannerFilters';
import { calendarTypeStyle } from './CalendarTimeGrid';
import { calendarTaskKey, isTaskDone, overdueDays } from './presentation';

const SOURCE_COLOURS: Record<CalendarSourceKey, string> = {
  includeMyEvents: '#3b82f6',
  includeAssignedTasks: '#8b5cf6',
  includeDepartmentEvents: '#0d9488',
};
const LEGEND_TYPES = ['Meeting', 'Focus', 'Deadline', 'Reminder', 'Task', 'Support'] as const;
const UPCOMING_LIMIT = 6;

type Upcoming = {
  key: string;
  when: Date;
  label: string;
  title: string;
  open: () => void;
  type: string;
  color?: string | null;
};

/** Left rail: mini month to jump around, which calendars are shown, colour legend and the next few items. */
export default function CalendarSideRail({
  copy,
  anchorDate,
  selectedDate,
  events,
  tasks,
  sources,
  onToggleSource,
  onPickDay,
  onShiftMonth,
  onOpenEvent,
  onOpenTask,
}: {
  copy: CalendarCopy;
  anchorDate: Date;
  selectedDate: Date | null;
  events: CalendarEventSummary[];
  tasks: CalendarTaskItem[];
  sources: CalendarSources;
  onToggleSource: (key: CalendarSourceKey, value: boolean) => void;
  onPickDay: (day: Date) => void;
  onShiftMonth: (direction: -1 | 1) => void;
  onOpenEvent: (id: number) => void;
  onOpenTask: (task: CalendarTaskItem) => void;
}) {
  const monthStart = startOfMonth(anchorDate);
  const days = eachDayOfInterval({
    start: startOfWeek(monthStart, { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(monthStart), { weekStartsOn: 1 }),
  });

  // Which days have work (and whether any of it is overdue), from what is loaded for the current view.
  const density = React.useMemo(() => {
    const map = new Map<string, { count: number; overdue: boolean }>();
    const bump = (day: Date, overdue = false) => {
      const key = format(day, 'yyyy-MM-dd');
      const entry = map.get(key) ?? { count: 0, overdue: false };
      entry.count += 1;
      entry.overdue ||= overdue;
      map.set(key, entry);
    };
    events.forEach(event => bump(parseISO(event.startDateTime)));
    tasks.forEach(task => {
      if (task.dueDate) bump(parseISO(task.dueDate), overdueDays(task) > 0);
    });
    return map;
  }, [events, tasks]);

  const upcoming = React.useMemo<Upcoming[]>(() => {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const items: Upcoming[] = [
      ...events
        .filter(event => parseISO(event.endDateTime) >= now)
        .map(event => ({
          key: `e-${event.id}`,
          when: parseISO(event.startDateTime),
          label: event.allDay ? copy.formAllDay : format(parseISO(event.startDateTime), 'HH:mm'),
          title: event.title,
          open: () => onOpenEvent(event.id),
          type: String(event.eventType),
          color: event.color,
        })),
      ...tasks
        .filter(task => task.dueDate && !isTaskDone(task) && parseISO(task.dueDate) >= todayStart)
        .map(task => ({
          key: `t-${task.id}`,
          when: parseISO(task.dueDate!),
          label: calendarTaskKey(task),
          title: task.title,
          open: () => onOpenTask(task),
          type: 'Task',
        })),
    ];
    return items.sort((a, b) => +a.when - +b.when).slice(0, UPCOMING_LIMIT);
  }, [copy.formAllDay, events, onOpenEvent, onOpenTask, tasks]);

  const weekdays = days
    .slice(0, 7)
    .map(day => new Intl.DateTimeFormat(copy.localeCode, { weekday: 'narrow' }).format(day));
  const sourceLabels: Record<CalendarSourceKey, string> = {
    includeMyEvents: copy.myEvents,
    includeAssignedTasks: copy.assignedTasks,
    includeDepartmentEvents: copy.departmentEvents,
  };

  return (
    <aside className="cal-rail" aria-label={copy.railLabel}>
      <section
        className="cal-rail-month"
        aria-label={new Intl.DateTimeFormat(copy.localeCode, { month: 'long', year: 'numeric' }).format(monthStart)}
      >
        <header>
          <strong>
            {new Intl.DateTimeFormat(copy.localeCode, { month: 'long', year: 'numeric' }).format(monthStart)}
          </strong>
          <span>
            <button
              type="button"
              className="calendar-button calendar-icon-button"
              aria-label={copy.railPreviousMonth}
              onClick={() => onShiftMonth(-1)}
            >
              <ChevronLeft fontSize="small" />
            </button>
            <button
              type="button"
              className="calendar-button calendar-icon-button"
              aria-label={copy.railNextMonth}
              onClick={() => onShiftMonth(1)}
            >
              <ChevronRight fontSize="small" />
            </button>
          </span>
        </header>
        <div className="cal-rail-grid" role="grid">
          {weekdays.map((label, index) => (
            <span key={`w-${index}`} className="cal-rail-weekday" aria-hidden="true">
              {label}
            </span>
          ))}
          {days.map(day => {
            const key = format(day, 'yyyy-MM-dd');
            const info = density.get(key);
            const today = isSameDay(day, new Date());
            const selected = !!selectedDate && isSameDay(day, selectedDate);
            return (
              <button
                key={key}
                type="button"
                className="cal-rail-day"
                data-outside={!isSameMonth(day, monthStart) || undefined}
                data-today={today || undefined}
                data-selected={selected || undefined}
                aria-label={`${new Intl.DateTimeFormat(copy.localeCode, { dateStyle: 'full' }).format(day)}${info ? ` · ${info.count}` : ''}`}
                aria-current={today ? 'date' : undefined}
                onClick={() => onPickDay(day)}
              >
                {format(day, 'd')}
                {info ? (
                  <span className="cal-rail-dot" data-overdue={info.overdue || undefined} aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      </section>

      <section className="cal-rail-section">
        <h3>{copy.railCalendars}</h3>
        {(Object.keys(sourceLabels) as CalendarSourceKey[]).map(key => (
          <label key={key} className="cal-rail-source">
            <input
              type="checkbox"
              checked={sources[key]}
              onChange={event => onToggleSource(key, event.target.checked)}
              style={{ accentColor: SOURCE_COLOURS[key] }}
            />
            <span>{sourceLabels[key]}</span>
          </label>
        ))}
      </section>

      <section className="cal-rail-section">
        <h3>{copy.railLegend}</h3>
        <ul className="cal-rail-legend">
          {LEGEND_TYPES.map(type => (
            <li key={type} style={calendarTypeStyle(type)}>
              <span aria-hidden="true" />
              {type === 'Task' ? copy.taskItem : codeLabel(copy, 'eventType', type)}
            </li>
          ))}
        </ul>
      </section>

      <section className="cal-rail-section">
        <h3>{copy.railUpcoming}</h3>
        {upcoming.length === 0 ? (
          <p className="cal-rail-empty">{copy.railNothingUpcoming}</p>
        ) : (
          <ul className="cal-rail-upcoming">
            {upcoming.map(item => (
              <li key={item.key}>
                <button type="button" style={calendarTypeStyle(item.type, item.color)} onClick={item.open}>
                  <span className="cal-rail-when">
                    {new Intl.DateTimeFormat(copy.localeCode, { day: 'numeric', month: 'short' }).format(item.when)}
                  </span>
                  <span className="cal-rail-item">
                    <span className="cal-rail-item-lead">{item.label}</span>
                    {item.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </aside>
  );
}
