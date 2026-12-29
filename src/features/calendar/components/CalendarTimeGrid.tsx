import React from 'react';
import { format, isSameDay, startOfDay } from 'date-fns';
import {
  dayHourSlots,
  dayLengthMinutes,
  isAllDay,
  isTask,
  layoutDayEvents,
  WORKING_HOURS,
  type CalendarItem,
} from '../utils/scheduling';
import type { CalendarTaskItem } from '../types';
import { codeLabel, type CalendarCopy } from '../utils/copy';
import { calendarTaskKey, overdueDays } from './presentation';

export type CalendarGridProps = {
  theme: 'light' | 'dark';
  days: Date[];
  itemsByDate: Record<string, CalendarItem[]>;
  copy: CalendarCopy;
  selectedDate: Date | null;
  onOpenEvent: (id: number) => void;
  onOpenTask: (task: CalendarTaskItem) => void;
  onSelectDay: (day: Date) => void;
  onCreateEventDay: (day: Date, preserveTime?: boolean) => void;
};

/** "GMT+3" style offset for the time axis corner (the full zone name stays in the tooltip). */
function utcOffsetLabel(at: Date) {
  try {
    return (
      new Intl.DateTimeFormat('en', { timeZoneName: 'shortOffset' })
        .formatToParts(at)
        .find(part => part.type === 'timeZoneName')?.value ?? ''
    );
  } catch {
    return Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop() ?? '';
  }
}

const EVENT_TYPE_HEX: Record<string, string> = {
  meeting: '#3b82f6',
  focus: '#10b981',
  deadline: '#f59e0b',
  reminder: '#06b6d4',
  task: '#8b5cf6',
  support: '#f43f5e',
};

/** Colour bar of an item: its own colour when it has a valid one, otherwise the colour of its type. */
export function calendarTypeStyle(type: string, color?: string | null): React.CSSProperties {
  return {
    '--calendar-event-color':
      color && /^#[0-9a-f]{6}$/i.test(color) ? color : EVENT_TYPE_HEX[type.toLowerCase()] || '#64748b',
  } as React.CSSProperties;
}

export default function CalendarTimeGrid(props: CalendarGridProps) {
  const { days, itemsByDate, copy, selectedDate, onSelectDay, onCreateEventDay, onOpenEvent, onOpenTask } = props;
  const [workingHours, setWorkingHours] = React.useState(false);
  const [now, setNow] = React.useState(new Date());
  const scrollRef = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  React.useEffect(() => {
    if (!scrollRef.current) return;
    const showsToday = days.some(day => isSameDay(day, new Date()));
    const minutesNow = new Date().getHours() * 60 + new Date().getMinutes();
    // One pixel is one minute: start a little before now, or at 07:00 on days without a "now".
    const scrollTop = showsToday ? Math.max(0, minutesNow - 90) : 7 * 60;
    scrollRef.current.scrollTop = workingHours ? 0 : scrollTop;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days[0]?.getTime(), workingHours]);
  const open = (item: CalendarItem) => (isTask(item) ? onOpenTask(item) : onOpenEvent(item.id));
  const isVisibleHour = (at: Date) =>
    !workingHours || (at.getHours() >= WORKING_HOURS.start && at.getHours() < WORKING_HOURS.end);
  const visibleSlots = (day: Date) => dayHourSlots(day).filter(isVisibleHour);
  // Minutes after midnight at the top of the grid.
  const origin = (day: Date) =>
    workingHours
      ? (+new Date(day.getFullYear(), day.getMonth(), day.getDate(), WORKING_HOURS.start) - +startOfDay(day)) / 60000
      : 0;
  const canvasHeight = (day: Date) => (workingHours ? visibleSlots(day).length * 60 : dayLengthMinutes(day));
  const axisSlots = visibleSlots(days.find(day => dayLengthMinutes(day) !== 1440) || days[0]);
  const local = (value: Date | string, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(copy.localeCode || 'en', options).format(
      typeof value === 'string' ? new Date(value) : value,
    );
  return (
    <>
      <div className="calendar-hours-control">
        <label>
          <input type="checkbox" checked={workingHours} onChange={event => setWorkingHours(event.target.checked)} />
          {copy.workingHours} <span className="calendar-muted">08:00–19:00</span>
        </label>
      </div>
      <div className={`calendar-time-grid ${days.length === 1 ? 'calendar-single-day' : ''}`} ref={scrollRef}>
        <div
          className="calendar-time-canvas"
          style={{
            gridTemplateColumns: `56px repeat(${days.length}, minmax(${days.length === 1 ? '0' : '112'}px, 1fr))`,
          }}
        >
          <div className="calendar-time-corner" title={Intl.DateTimeFormat().resolvedOptions().timeZone}>
            {utcOffsetLabel(now)}
          </div>
          {days.map(day => (
            <button
              type="button"
              key={`header-${+day}`}
              className={`calendar-time-day-heading ${isSameDay(day, now) ? 'is-today' : ''} ${selectedDate && isSameDay(day, selectedDate) ? 'is-selected' : ''}`}
              onClick={() => onSelectDay(day)}
            >
              <span>{local(day, { weekday: 'short' })}</span>
              <strong>{format(day, 'd')}</strong>
            </button>
          ))}
          <div className="calendar-all-day-label">{copy.formAllDay}</div>
          {days.map(day => {
            const allDayItems = (itemsByDate[format(day, 'yyyy-MM-dd')] || []).filter(isAllDay);
            return (
              <div key={`all-${+day}`} className="calendar-all-day-items">
                {allDayItems.slice(0, 3).map(item => {
                  const task = isTask(item);
                  const kind = task ? copy.taskItem : codeLabel(copy, 'eventType', item.eventType);
                  const late = task && overdueDays(item) > 0;
                  return (
                    <button
                      type="button"
                      key={`${task ? 'task' : 'event'}-${item.id}`}
                      className="calendar-event-chip"
                      data-overdue={late || undefined}
                      style={calendarTypeStyle(task ? 'Task' : item.eventType, task ? null : item.color)}
                      onClick={() => open(item)}
                      title={`${kind} · ${item.title}`}
                      aria-label={`${kind}, ${task ? `${calendarTaskKey(item)}, ` : ''}${item.title}`}
                    >
                      {task ? <span className="calendar-chip-key">{calendarTaskKey(item)}</span> : null}
                      {item.title}
                    </button>
                  );
                })}
                {allDayItems.length > 3 && (
                  <button type="button" className="calendar-overflow-button" onClick={() => onSelectDay(day)}>
                    +{allDayItems.length - 3} {copy.more}
                  </button>
                )}
              </div>
            );
          })}
          <div className="calendar-time-axis">
            {axisSlots.map((slot, index) => (
              <div key={+slot} style={{ height: Math.min(60, dayLengthMinutes(slot) - index * 60) }}>
                {format(slot, 'HH:mm')}
              </div>
            ))}
          </div>
          {days.map(day => (
            <div key={`day-${+day}`} className="calendar-time-day" style={{ height: canvasHeight(day) }}>
              {visibleSlots(day).map((slot, index) => (
                <button
                  key={+slot}
                  type="button"
                  className="calendar-hour-slot"
                  style={{ height: Math.min(60, dayLengthMinutes(day) - index * 60) }}
                  aria-label={`${copy.createEvent} ${local(day, { dateStyle: 'medium' })} ${format(slot, 'H:mm')}`}
                  onClick={() => onCreateEventDay(slot, true)}
                >
                  {axisSlots[index]?.getHours() !== slot.getHours() || dayLengthMinutes(day) !== 1440 ? (
                    <span className="calendar-slot-time">
                      {local(slot, { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })}
                    </span>
                  ) : null}
                </button>
              ))}
              {layoutDayEvents(itemsByDate[format(day, 'yyyy-MM-dd')] || [], day)
                .filter(segment => segment.end > origin(day) && segment.start < origin(day) + canvasHeight(day))
                .map(segment => {
                  const kind = codeLabel(copy, 'eventType', segment.item.eventType);
                  const start = local(segment.item.startDateTime, { timeStyle: 'short' });
                  const end = local(segment.item.endDateTime, { timeStyle: 'short' });
                  return (
                    <button
                      type="button"
                      key={segment.item.id}
                      className="calendar-time-event"
                      data-title-lines={
                        segment.end - segment.start >= 44
                          ? '2'
                          : segment.end - segment.start >= 28
                            ? '2-tight'
                            : undefined
                      }
                      style={{
                        ...calendarTypeStyle(segment.item.eventType, segment.item.color),
                        top: Math.max(0, segment.start - origin(day)),
                        height: Math.max(
                          3,
                          Math.min(segment.end - origin(day), canvasHeight(day)) -
                            Math.max(0, segment.start - origin(day)),
                        ),
                        left: `calc(${(segment.lane / segment.lanes) * 100}% + 3px)`,
                        width: `calc(${100 / segment.lanes}% - 6px)`,
                      }}
                      onClick={() => onOpenEvent(segment.item.id)}
                      title={`${kind} · ${segment.item.title} · ${start} – ${end}`}
                      aria-label={`${kind}, ${segment.item.title}, ${start} – ${end}`}
                    >
                      <strong>{segment.item.title}</strong>
                      {segment.end - segment.start >= 35 && (
                        <span>
                          {start} – {end}
                        </span>
                      )}
                    </button>
                  );
                })}
              {isSameDay(day, now) && isVisibleHour(now) && (
                <div
                  className="calendar-now-line"
                  style={{ top: (+now - +startOfDay(day)) / 60000 - origin(day) }}
                  aria-label={copy.currentTime}
                />
              )}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
