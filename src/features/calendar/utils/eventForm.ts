import type { CalendarEventDetail, CalendarEventPayload } from '../types';
import { toLocalDateTimeInput } from './calendarHelpers';
import { DEFAULT_START_HOUR } from './scheduling';

export const EVENT_TYPES = ['Meeting', 'Focus', 'Deadline', 'Reminder', 'Task', 'Support'];
export const VISIBILITY_OPTIONS = ['Private', 'Team', 'Department', 'Company'];
export const PRIORITY_OPTIONS = ['Low', 'Medium', 'High', 'Critical'];
export const STATUS_OPTIONS = ['Planned', 'Confirmed', 'InProgress', 'Done', 'Cancelled'];

const DEFAULT_REMINDER_MINUTES = 15;
const DEFAULT_COLOR = '#2563eb';
const DEFAULT_PRIORITY = 'Medium';
const DEFAULT_STATUS = 'Planned';
const DEFAULT_DURATION_MS = 60 * 60 * 1000;

/** Values of the create dialog: a private one-hour meeting, or one without a time when no start is given. */
export function newEventForm(productId: number | null, start?: Date): CalendarEventPayload {
  const end = start && new Date(start.getTime() + DEFAULT_DURATION_MS);
  return {
    productId: productId ?? 0,
    title: '',
    description: '',
    startDateTime: toLocalDateTimeInput(start?.toISOString()),
    endDateTime: toLocalDateTimeInput(end?.toISOString()),
    allDay: false,
    eventType: 'Meeting',
    visibility: 'Private',
    relatedTaskId: null,
    location: '',
    meetingUrl: '',
    participantUserIds: [],
    reminderMinutes: DEFAULT_REMINDER_MINUTES,
    color: DEFAULT_COLOR,
    priority: DEFAULT_PRIORITY,
    status: DEFAULT_STATUS,
    departmentId: null,
    recurrenceRule: '',
  };
}

/** Values of the edit dialog. The organizer is not listed as a participant that can be removed. */
export function eventFormFrom(event: CalendarEventDetail): CalendarEventPayload {
  return {
    productId: event.productId,
    title: event.title,
    description: event.description ?? '',
    startDateTime: toLocalDateTimeInput(event.startDateTime),
    endDateTime: toLocalDateTimeInput(event.endDateTime),
    allDay: event.allDay,
    eventType: event.eventType,
    visibility: event.visibility,
    relatedTaskId: event.relatedTaskId ?? null,
    location: event.location ?? '',
    meetingUrl: event.meetingUrl ?? '',
    participantUserIds: event.participants.filter(item => !item.isOrganizer).map(item => item.userId),
    reminderMinutes: event.reminderMinutes ?? DEFAULT_REMINDER_MINUTES,
    color: event.color ?? DEFAULT_COLOR,
    priority: event.priority ?? DEFAULT_PRIORITY,
    status: event.status ?? DEFAULT_STATUS,
    departmentId: event.departmentId ?? null,
    recurrenceRule: '',
  };
}

/** A day without a time (midnight) means "that day"; plan it for the start of the working day. */
export function plannedStartOn(day: Date) {
  const start = new Date(day);
  if (start.getHours() === 0 && start.getMinutes() === 0) start.setHours(DEFAULT_START_HOUR, 0, 0, 0);
  return start;
}
