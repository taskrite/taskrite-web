import type { SprintMarker } from '../utils/sprintMarkers';
import Add from '@/components/icons/material/Add';
import React from 'react';
import { format, isSameDay, isSameMonth, startOfDay } from 'date-fns';
import { calendarTypeStyle, type CalendarGridProps } from './CalendarTimeGrid';
import { codeLabel } from '../utils/copy';
import { isTask, type CalendarItem } from '../utils/scheduling';
import { calendarTaskKey, overdueDays } from './presentation';

function CalendarScheduleRow({
  item,
  date,
  copy,
  onOpenEvent,
  onOpenTask,
}: {
  item: CalendarItem;
  date?: Date | null;
  copy: CalendarGridProps['copy'];
  onOpenEvent: CalendarGridProps['onOpenEvent'];
  onOpenTask: CalendarGridProps['onOpenTask'];
}) {
  const task = isTask(item);
  const type = task ? 'Task' : item.eventType;
  const kindLabel = task ? copy.taskItem : codeLabel(copy, 'eventType', item.eventType);
  // Tasks lead with their key (AM-12); events with their start time. The type colour bar says what it is.
  const late = task && overdueDays(item) > 0;
  const lead = task
    ? calendarTaskKey(item)
    : item.allDay
      ? copy.formAllDay
      : date && new Date(item.startDateTime) < startOfDay(date)
        ? copy.continues
        : new Intl.DateTimeFormat(copy.localeCode, { hour: '2-digit', minute: '2-digit' }).format(
            new Date(item.startDateTime),
          );
  const label = `${kindLabel} · ${lead} · ${item.title}${late ? ` · ${copy.dayOverdueShort}` : ''}`;
  return (
    <button
      type="button"
      className="calendar-schedule-row"
      data-kind={task ? 'task' : 'event'}
      data-overdue={late || undefined}
      style={calendarTypeStyle(type, task ? null : item.color)}
      title={label}
      aria-label={label}
      onClick={event => {
        event.stopPropagation();
        if (task) onOpenTask(item);
        else onOpenEvent(item.id);
      }}
    >
      <time className={task ? 'calendar-schedule-key' : undefined}>{lead}</time>
      <span className="calendar-schedule-title">{item.title}</span>
    </button>
  );
}
export default function CalendarMonthGrid(
  props: CalendarGridProps & { anchorDate: Date; sprintMarkers?: Record<string, SprintMarker[]> },
) {
  const { days, anchorDate, selectedDate, copy, itemsByDate, onSelectDay, onCreateEventDay, sprintMarkers } = props;
  const ref = React.useRef<HTMLDivElement>(null);
  const [visibleLimit, setVisibleLimit] = React.useState(3);
  React.useEffect(() => {
    const cell = ref.current?.querySelector<HTMLElement>('.calendar-month-cell');
    if (!cell || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      // Reserve the date heading, cell padding and the overflow action.
      setVisibleLimit(Math.max(1, Math.min(3, Math.floor((cell.clientHeight - 64) / 28))));
    });
    observer.observe(cell);
    return () => observer.disconnect();
  }, []);
  const dateLabel = (day: Date) => new Intl.DateTimeFormat(copy.localeCode, { dateStyle: 'full' }).format(day);
  return (
    <div
      className="calendar-month"
      role="grid"
      aria-label={copy.month}
      ref={ref}
      style={{ '--calendar-week-count': days.length / 7 } as React.CSSProperties}
    >
      <div className="calendar-month-weekdays" role="row">
        {days.slice(0, 7).map(day => (
          <div role="columnheader" key={+day}>
            {new Intl.DateTimeFormat(copy.localeCode, { weekday: 'short' }).format(day)}
          </div>
        ))}
      </div>
      {Array.from({ length: days.length / 7 }, (_, week) => (
        <div role="row" className="calendar-month-week" key={week}>
          {days.slice(week * 7, week * 7 + 7).map((day, index) => {
            const dateKey = format(day, 'yyyy-MM-dd');
            const items = itemsByDate[dateKey] || [];
            const selected = !!selectedDate && isSameDay(day, selectedDate);
            const today = isSameDay(day, new Date());
            return (
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus -- clicking empty cell space is a pointer shortcut; the day button inside is the focusable, keyboard-operable control (arrow keys included).
              <section
                key={dateKey}
                role="gridcell"
                aria-selected={selected}
                className={`calendar-month-cell ${day.getDay() === 0 || day.getDay() === 6 ? 'is-weekend' : ''} ${today ? 'is-today' : ''} ${selected ? 'is-selected' : ''} ${!isSameMonth(day, anchorDate) ? 'outside-month' : ''}`}
                onClick={event => {
                  if (!(event.target as HTMLElement).closest('button')) onSelectDay(day);
                }}
              >
                <div className="calendar-month-date">
                  <button
                    type="button"
                    data-calendar-date={dateKey}
                    aria-label={dateLabel(day)}
                    aria-current={today ? 'date' : undefined}
                    onClick={() => onSelectDay(day)}
                    onKeyDown={event => {
                      const offsets: Record<string, number> = {
                        ArrowLeft: -1,
                        ArrowRight: 1,
                        ArrowUp: -7,
                        ArrowDown: 7,
                        Home: -index,
                        End: 6 - index,
                      };
                      if (!(event.key in offsets)) return;
                      event.preventDefault();
                      const next = days[week * 7 + index + offsets[event.key]];
                      if (next)
                        ref.current
                          ?.querySelector<HTMLElement>(`[data-calendar-date="${format(next, 'yyyy-MM-dd')}"]`)
                          ?.focus();
                    }}
                  >
                    {format(day, 'd')}
                  </button>
                  <button
                    type="button"
                    className="calendar-day-add"
                    onClick={() => onCreateEventDay(day)}
                    aria-label={`${copy.createEvent} · ${dateLabel(day)}`}
                  >
                    <Add sx={{ fontSize: 16 }} />
                  </button>
                </div>
                {sprintMarkers?.[dateKey]?.map(marker => (
                  <p
                    key={`${marker.kind}-${marker.id}`}
                    className="calendar-sprint-marker"
                    data-kind={marker.kind}
                    data-status={marker.status}
                    data-overlap={marker.overlapNote ? 'true' : undefined}
                    title={marker.overlapNote ? `${marker.label} · ${marker.overlapNote}` : marker.label}
                  >
                    {marker.overlapNote && <span aria-hidden="true">⚠ </span>}
                    {marker.label}
                    {marker.overlapNote && <span className="sr-only"> · {marker.overlapNote}</span>}
                  </p>
                ))}
                <div className="calendar-month-events">
                  {items.slice(0, visibleLimit).map(item => (
                    <CalendarScheduleRow key={`${isTask(item) ? 'task' : 'event'}-${item.id}`} item={item} {...props} />
                  ))}
                  {items.length > visibleLimit && (
                    <button type="button" className="calendar-overflow-button" onClick={() => onSelectDay(day)}>
                      +{items.length - visibleLimit} {copy.more}
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ))}
    </div>
  );
}
