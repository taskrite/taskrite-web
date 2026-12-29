import Add from '@/components/icons/material/Add';
import Close from '@/components/icons/material/Close';
import Schedule from '@/components/icons/material/Schedule';
import ChevronLeft from '@/components/icons/material/ChevronLeft';
import ChevronRight from '@/components/icons/material/ChevronRight';
import VideocamOutlined from '@/components/icons/material/VideocamOutlined';
import React from 'react';
import { isBefore, parseISO, startOfDay } from 'date-fns';
import type { CalendarEventSummary, CalendarTaskItem } from '../types';
import { codeLabel, type CalendarCopy } from '../utils/copy';
import { calendarTypeStyle } from './CalendarTimeGrid';
import {
  AssigneeChip,
  TaskPriority,
  calendarTaskKey,
  isTaskDone,
  taskStatusText,
  taskStatusTone,
} from './presentation';

type Props = {
  theme: 'light' | 'dark';
  copy: CalendarCopy;
  open: boolean;
  date: Date | null;
  events: CalendarEventSummary[];
  tasks: CalendarTaskItem[];
  onClose: () => void;
  onPreviousDay: () => void;
  onNextDay: () => void;
  onCreateEvent: (day: Date) => void;
  onOpenEvent: (id: number) => void;
  onOpenTask: (task: CalendarTaskItem) => void;
};

const timeFormat = (copy: CalendarCopy) =>
  new Intl.DateTimeFormat(copy.localeCode, { hour: '2-digit', minute: '2-digit' });

function TaskRow({
  task,
  copy,
  overdue,
  onOpenTask,
}: {
  task: CalendarTaskItem;
  copy: CalendarCopy;
  overdue: boolean;
  onOpenTask: Props['onOpenTask'];
}) {
  return (
    <button
      type="button"
      className="cal-day-row"
      data-overdue={overdue || undefined}
      style={calendarTypeStyle('task')}
      onClick={() => onOpenTask(task)}
    >
      <span className="cal-day-row-time">{overdue ? copy.dayOverdueShort : copy.dayDueShort}</span>
      <span className="cal-day-row-main">
        <span className="cal-day-row-title">
          <span className="cal-day-row-key">{calendarTaskKey(task)}</span>
          {task.title}
        </span>
        <span className="cal-day-row-meta">
          <span className="tr-status-pill" data-tone={taskStatusTone(task)}>
            {taskStatusText(task, copy.localeCode)}
          </span>
          <TaskPriority priority={task.priority} localeCode={copy.localeCode} />
          <AssigneeChip name={task.assigneeName} unassignedLabel={copy.dayUnassigned} />
        </span>
      </span>
    </button>
  );
}

function EventRow({
  event,
  copy,
  onOpenEvent,
}: {
  event: CalendarEventSummary;
  copy: CalendarCopy;
  onOpenEvent: Props['onOpenEvent'];
}) {
  const start = timeFormat(copy).format(parseISO(event.startDateTime));
  const end = timeFormat(copy).format(parseISO(event.endDateTime));
  const typeLabel = codeLabel(copy, 'eventType', event.eventType);
  return (
    <button
      type="button"
      className="cal-day-row"
      style={calendarTypeStyle(String(event.eventType), event.color)}
      onClick={() => onOpenEvent(event.id)}
    >
      <span className="cal-day-row-time">
        {event.allDay ? (
          copy.formAllDay
        ) : (
          <>
            <span>{start}</span>
            <span className="cal-day-row-end">{end}</span>
          </>
        )}
      </span>
      <span className="cal-day-row-main">
        <span className="cal-day-row-title">{event.title}</span>
        <span className="cal-day-row-meta">
          <span className="cal-day-row-type">{typeLabel}</span>
          {event.location ? <span className="cal-day-row-muted">{event.location}</span> : null}
          {event.meetingUrl ? (
            <span className="cal-day-row-muted cal-day-row-join">
              <VideocamOutlined fontSize="inherit" />
              {copy.dayOnline}
            </span>
          ) : null}
        </span>
      </span>
    </button>
  );
}

/** "Day summary" panel: what is overdue, due and scheduled on the selected day, with a compact quick-add. */
export default function CalendarDayInspector(props: Props) {
  const { date, copy, events, tasks, onCreateEvent } = props;
  if (!props.open || !date) return null;
  const past = isBefore(startOfDay(date), startOfDay(new Date()));
  const overdue = past ? tasks.filter(task => !isTaskDone(task)) : [];
  const due = tasks.filter(task => !overdue.includes(task));
  const timed = events
    .filter(item => !item.allDay)
    .sort((a, b) => +parseISO(a.startDateTime) - +parseISO(b.startDateTime));
  const allDayEvents = events.filter(item => item.allDay);
  const total = tasks.length + events.length;

  const summary =
    [
      tasks.length ? `${tasks.length} ${tasks.length === 1 ? copy.dayTaskOne : copy.dayTaskOther}` : '',
      events.length ? `${events.length} ${events.length === 1 ? copy.dayPlanOne : copy.dayPlanOther}` : '',
      overdue.length ? `${overdue.length} ${copy.dayOverdueCount}` : '',
    ]
      .filter(Boolean)
      .join(' · ') || copy.noScheduledWorkForDay;

  return (
    <aside
      className="calendar-day-inspector cal-day-sheet"
      aria-label={new Intl.DateTimeFormat(copy.localeCode, { dateStyle: 'full' }).format(date)}
    >
      <header className="cal-day-sheet-header">
        <div className="cal-day-sheet-nav">
          <button
            type="button"
            className="calendar-button calendar-icon-button"
            aria-label={copy.previous}
            onClick={props.onPreviousDay}
          >
            <ChevronLeft fontSize="small" />
          </button>
          <button
            type="button"
            className="calendar-button calendar-icon-button"
            aria-label={copy.next}
            onClick={props.onNextDay}
          >
            <ChevronRight fontSize="small" />
          </button>
        </div>
        <div className="cal-day-sheet-heading">
          <p>{new Intl.DateTimeFormat(copy.localeCode, { weekday: 'long' }).format(date)}</p>
          <h2>
            {new Intl.DateTimeFormat(copy.localeCode, { day: 'numeric', month: 'long', year: 'numeric' }).format(date)}
          </h2>
        </div>
        <button
          type="button"
          className="calendar-button calendar-icon-button"
          onClick={props.onClose}
          aria-label={copy.close}
        >
          <Close fontSize="small" />
        </button>
      </header>

      <div className="cal-day-sheet-summary">
        <span data-has-overdue={overdue.length > 0 || undefined}>{summary}</span>
        <button type="button" className="calendar-button cal-day-sheet-add" onClick={() => onCreateEvent(date)}>
          <Add fontSize="small" />
          {copy.dayAddPlan}
        </button>
      </div>

      {total === 0 ? (
        <div className="calendar-day-empty">
          <span aria-hidden="true">
            <Schedule />
          </span>
          <p>{copy.noScheduledWorkForDay}</p>
        </div>
      ) : (
        <div className="cal-day-sheet-groups">
          {overdue.length > 0 && (
            <section>
              <h3 data-tone="danger">
                {copy.dayGroupOverdue}
                <span>{overdue.length}</span>
              </h3>
              {overdue.map(task => (
                <TaskRow key={`t-${task.id}`} task={task} copy={copy} overdue onOpenTask={props.onOpenTask} />
              ))}
            </section>
          )}
          {due.length > 0 && (
            <section>
              <h3>
                {copy.dayGroupDue}
                <span>{due.length}</span>
              </h3>
              {due.map(task => (
                <TaskRow key={`t-${task.id}`} task={task} copy={copy} overdue={false} onOpenTask={props.onOpenTask} />
              ))}
            </section>
          )}
          {timed.length > 0 && (
            <section>
              <h3>
                {copy.dayGroupMeetings}
                <span>{timed.length}</span>
              </h3>
              {timed.map(event => (
                <EventRow key={`e-${event.id}`} event={event} copy={copy} onOpenEvent={props.onOpenEvent} />
              ))}
            </section>
          )}
          {allDayEvents.length > 0 && (
            <section>
              <h3>
                {copy.formAllDay}
                <span>{allDayEvents.length}</span>
              </h3>
              {allDayEvents.map(event => (
                <EventRow key={`e-${event.id}`} event={event} copy={copy} onOpenEvent={props.onOpenEvent} />
              ))}
            </section>
          )}
        </div>
      )}
    </aside>
  );
}
