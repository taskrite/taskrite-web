import { addDays, format, isValid, parseISO, startOfDay } from 'date-fns';
import type { CalendarEventPayload, CalendarEventSummary, CalendarTaskItem } from '../types';

/** Hours shown by "working hours only" and used for default plans (08:00-19:00). */
export const WORKING_HOURS = { start: 8, end: 19 };
/** Plans without a chosen time start here. */
export const DEFAULT_START_HOUR = 9;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const MIN_LEAD_MINUTES = 15;

export type CalendarItem = CalendarEventSummary | CalendarTaskItem;
export const isTask = (item: CalendarItem): item is CalendarTaskItem => !('startDateTime' in item);
export const isAllDay = (item: CalendarItem) => isTask(item) || item.allDay;

// API values are interpreted with the application's existing browser-local policy.
// Offset-bearing timestamps are instants; offset-free timestamps remain local wall time.
export function occursOnDay(item: CalendarItem, day: Date) {
  const start = parseISO(isTask(item) ? item.dueDate || '' : item.startDateTime);
  if (!isValid(start)) return false;
  if (isTask(item)) return format(start, 'yyyy-MM-dd') === format(day, 'yyyy-MM-dd');
  const end = parseISO(item.endDateTime);
  if (!isValid(end) || end < start) return false;
  const dayStart = startOfDay(day);
  const nextDay = addDays(dayStart, 1);
  if (item.allDay) return startOfDay(start) <= dayStart && startOfDay(end) >= dayStart;
  return start < nextDay && (end > dayStart || (+start === +end && start >= dayStart));
}

export function groupCalendarItems(events: CalendarEventSummary[], tasks: CalendarTaskItem[], days: Date[]) {
  return Object.fromEntries(
    days.map(day => [
      format(day, 'yyyy-MM-dd'),
      [...events, ...tasks]
        .filter(item => occursOnDay(item, day))
        .sort((a, b) => {
          if (isAllDay(a) !== isAllDay(b)) return isAllDay(a) ? -1 : 1;
          const date = (item: CalendarItem) =>
            parseISO(isTask(item) ? item.dueDate || '' : item.startDateTime).getTime();
          return date(a) - date(b) || a.id - b.id;
        }),
    ]),
  );
}

export type TimedSegment = { item: CalendarEventSummary; start: number; end: number; lane: number; lanes: number };

/** 1440, except on the days the clocks change. */
export function dayLengthMinutes(day: Date) {
  return (+addDays(startOfDay(day), 1) - +startOfDay(day)) / MINUTE_MS;
}

export function dayHourSlots(day: Date) {
  const start = +startOfDay(day);
  return Array.from({ length: Math.ceil(dayLengthMinutes(day) / 60) }, (_, hour) => new Date(start + hour * HOUR_MS));
}

/** Places the timed events of a day; events that overlap share the width in lanes. */
export function layoutDayEvents(items: CalendarItem[], day: Date): TimedSegment[] {
  const dayStart = startOfDay(day);
  const nextDay = addDays(dayStart, 1);
  const segments: TimedSegment[] = items
    .flatMap(item => {
      if (isTask(item) || item.allDay || !occursOnDay(item, day)) return [];
      const start = parseISO(item.startDateTime);
      const end = parseISO(item.endDateTime);
      const from = Math.max(0, (+start - +dayStart) / MINUTE_MS);
      const to = (Math.min(+nextDay, +end) - +dayStart) / MINUTE_MS;
      return [{ item, start: from, end: Math.max(from, to), lane: 0, lanes: 1 }];
    })
    .sort((a, b) => a.start - b.start || b.end - a.end || a.item.id - b.item.id);
  let cluster: TimedSegment[] = [];
  let clusterEnd = -1;
  let laneEnds: number[] = [];
  const finish = () =>
    cluster.forEach(segment => {
      segment.lanes = laneEnds.length;
    });
  for (const segment of segments) {
    if (segment.start >= clusterEnd) {
      finish();
      cluster = [];
      laneEnds = [];
    }
    let lane = laneEnds.findIndex(end => end <= segment.start);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = segment.end;
    segment.lane = lane;
    cluster.push(segment);
    clusterEnd = Math.max(...cluster.map(item => item.end));
  }
  finish();
  return segments;
}

/** Clock used for "is this in the past" checks; tests replace `now` to pin the date. */
export const calendarClock = { now: () => new Date() };

/**
 * Default start for a new plan: the next half hour, at least 15 minutes ahead, inside working hours
 * (08:00-19:00). Outside them it moves to 09:00 of the same or the next day, so a default plan never
 * starts in the middle of the night or with a reminder that is already in the past.
 */
export function nextPlanningSlot(now: Date = calendarClock.now()) {
  const slot = new Date(now.getTime() + MIN_LEAD_MINUTES * MINUTE_MS);
  slot.setSeconds(0, 0);
  const minutes = slot.getMinutes();
  if (minutes !== 0 && minutes !== 30) slot.setMinutes(minutes < 30 ? 30 : 60);
  if (slot.getHours() < WORKING_HOURS.start) slot.setHours(DEFAULT_START_HOUR, 0, 0, 0);
  else if (slot.getHours() >= WORKING_HOURS.end) {
    slot.setDate(slot.getDate() + 1);
    slot.setHours(DEFAULT_START_HOUR, 0, 0, 0);
  }
  return slot;
}

/** Moves the start and keeps the planned duration, so changing the start never leaves the end before it. */
export function moveStartKeepingDuration(
  form: Pick<CalendarEventPayload, 'startDateTime' | 'endDateTime'>,
  nextStart: string,
) {
  const start = parseISO(form.startDateTime);
  const end = parseISO(form.endDateTime);
  const next = parseISO(nextStart);
  if (!isValid(next)) return { startDateTime: nextStart, endDateTime: form.endDateTime };
  const duration = isValid(start) && isValid(end) && end > start ? +end - +start : HOUR_MS;
  return { startDateTime: nextStart, endDateTime: format(new Date(+next + duration), "yyyy-MM-dd'T'HH:mm") };
}

export function validateCalendarPlan(form: CalendarEventPayload, now: Date = calendarClock.now()) {
  const errors: Partial<
    Record<'title' | 'startDateTime' | 'endDateTime' | 'meetingUrl' | 'reminderMinutes' | 'departmentId', string>
  > = {};
  if (!form.title.trim()) errors.title = 'title';
  const start = parseISO(form.startDateTime);
  const end = parseISO(form.endDateTime);
  if (!isValid(start)) errors.startDateTime = 'start';
  if (!isValid(end) || (isValid(start) && (form.allDay ? startOfDay(end) < startOfDay(start) : end <= start)))
    errors.endDateTime = 'end';
  if (form.meetingUrl?.trim()) {
    try {
      if (!['https:', 'http:'].includes(new URL(form.meetingUrl).protocol)) errors.meetingUrl = 'url';
    } catch {
      errors.meetingUrl = 'url';
    }
  }
  if (form.reminderMinutes != null && (!Number.isInteger(form.reminderMinutes) || form.reminderMinutes < 0))
    errors.reminderMinutes = 'reminder';
  // The server rejects a reminder that would fire in the past; say so on the field instead of a generic error.
  else if (
    !form.allDay &&
    form.reminderMinutes != null &&
    form.reminderMinutes > 0 &&
    isValid(start) &&
    +start - form.reminderMinutes * MINUTE_MS < +now
  )
    errors.reminderMinutes = 'reminderPast';
  if (form.visibility === 'Department' && !form.departmentId) errors.departmentId = 'department';
  return errors;
}
