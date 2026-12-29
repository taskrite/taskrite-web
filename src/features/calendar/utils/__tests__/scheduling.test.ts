import { addDays, format } from 'date-fns';
import {
  dayLengthMinutes,
  groupCalendarItems,
  layoutDayEvents,
  occursOnDay,
  validateCalendarPlan,
} from '../scheduling';
import { getDateRange, toLocalDateTimeInput } from '../calendarHelpers';
import type { CalendarEventPayload, CalendarEventSummary } from '../../types';

export const sampleEvent = (overrides: Partial<CalendarEventSummary> = {}): CalendarEventSummary => ({
  id: 1,
  productId: 1,
  ownerUserId: 7,
  title: 'Design review',
  startDateTime: '2026-10-15T09:00:00',
  endDateTime: '2026-10-15T10:00:00',
  allDay: false,
  eventType: 'Meeting',
  visibility: 'Private',
  isOwner: true,
  isInvited: false,
  participantCount: 0,
  isTaskBacked: false,
  ...overrides,
});
const day = new Date(2026, 9, 15);

it('places a cross-midnight event on every occupied day, excluding the exact midnight end', () => {
  const event = sampleEvent({ startDateTime: '2026-10-14T23:30:00', endDateTime: '2026-10-16T00:00:00' });
  const grouped = groupCalendarItems([event], [], [addDays(day, -1), day, addDays(day, 1)]);
  expect(grouped['2026-10-14']).toEqual([event]);
  expect(grouped['2026-10-15']).toEqual([event]);
  expect(grouped['2026-10-16']).toEqual([]);
  expect(layoutDayEvents([event], day)[0]).toMatchObject({ start: 0, end: 1440 });
  expect(layoutDayEvents([event], addDays(day, -1))[0]).toMatchObject({ start: 1410, end: 1440 });
});

it('retains the existing inclusive all-day date convention and task due-date placement', () => {
  const event = sampleEvent({ allDay: true, startDateTime: '2026-10-14T00:00:00', endDateTime: '2026-10-16T00:00:00' });
  expect(occursOnDay(event, addDays(day, 1))).toBe(true);
  expect(layoutDayEvents([event], day)).toEqual([]);
  expect(
    groupCalendarItems([], [{ id: 9, productId: 1, title: 'Ship', dueDate: '2026-10-15' }], [day])['2026-10-15'],
  ).toHaveLength(1);
});

it('assigns distinct lanes for three simultaneous events and reuses the full width afterward', () => {
  const events = [
    sampleEvent(),
    sampleEvent({ id: 2 }),
    sampleEvent({ id: 3 }),
    sampleEvent({ id: 4, startDateTime: '2026-10-15T10:00:00', endDateTime: '2026-10-15T10:05:00' }),
  ];
  const positions = layoutDayEvents(events, day);
  expect(positions.slice(0, 3).map(item => item.lane)).toEqual([0, 1, 2]);
  expect(positions.slice(0, 3).map(item => item.lanes)).toEqual([3, 3, 3]);
  expect(positions[3]).toMatchObject({ start: 600, end: 605, lane: 0, lanes: 1 });
});

it('preserves true 5-minute durations and makes midnight and late-night events visible', () => {
  expect(
    layoutDayEvents(
      [sampleEvent({ startDateTime: '2026-10-15T00:00:00', endDateTime: '2026-10-15T00:05:00' })],
      day,
    )[0],
  ).toMatchObject({ start: 0, end: 5 });
  expect(
    layoutDayEvents(
      [sampleEvent({ startDateTime: '2026-10-15T23:50:00', endDateTime: '2026-10-15T23:55:00' })],
      day,
    )[0],
  ).toMatchObject({ start: 1430, end: 1435 });
});

it('ignores invalid dates and reversed intervals without crashing the calendar', () => {
  expect(
    layoutDayEvents(
      [sampleEvent({ startDateTime: 'invalid' }), sampleEvent({ endDateTime: '2026-10-14T00:00:00' })],
      day,
    ),
  ).toEqual([]);
});

it('queries through the end of Sunday for a weekly range', () => {
  const range = getDateRange(day, 'week');
  expect(format(range.start, 'yyyy-MM-dd HH:mm:ss.SSS')).toBe('2026-10-12 00:00:00.000');
  expect(format(range.end, 'yyyy-MM-dd HH:mm:ss.SSS')).toBe('2026-10-18 23:59:59.999');
});

it('validates title, reversed times, meeting URL, reminder, and department without changing payload semantics', () => {
  const form: CalendarEventPayload = { ...sampleEvent(), participantUserIds: [] };
  expect(validateCalendarPlan(form, new Date(2026, 0, 1))).toEqual({});
  expect(
    validateCalendarPlan(
      {
        ...form,
        title: '',
        endDateTime: '2026-10-15T08:00',
        meetingUrl: 'javascript:alert(1)',
        reminderMinutes: -1,
        visibility: 'Department',
        departmentId: null,
      },
      new Date(2026, 0, 1),
    ),
  ).toEqual({
    title: 'title',
    endDateTime: 'end',
    meetingUrl: 'url',
    reminderMinutes: 'reminder',
    departmentId: 'department',
  });
  expect(validateCalendarPlan({ ...form, endDateTime: '2026-10-16T01:00' }, new Date(2026, 0, 1))).toEqual({});
});

it('round-trips local edit values and respects explicit timestamp offsets', () => {
  expect(toLocalDateTimeInput('2026-10-15T09:15:00')).toBe('2026-10-15T09:15');
  const instant = '2026-10-15T09:15:00Z';
  const converted = toLocalDateTimeInput(instant);
  expect(new Date(converted).getTime()).toBe(Date.parse(instant));
});

it('uses the host timezone rules across spring and autumn DST boundaries', () => {
  if (process.env.TZ === 'America/New_York')
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('America/New_York');
  const springBefore = new Date('2026-03-08T01:30:00-05:00');
  const springAfter = new Date('2026-03-08T03:30:00-04:00');
  expect(+springAfter - +springBefore).toBe(60 * 60 * 1000);
  const autumnFirst = new Date('2026-11-01T01:30:00-04:00');
  const autumnSecond = new Date('2026-11-01T01:30:00-05:00');
  expect(+autumnSecond - +autumnFirst).toBe(60 * 60 * 1000);
  if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'America/New_York') {
    expect(toLocalDateTimeInput(springBefore.toISOString())).toBe('2026-03-08T01:30');
    expect(toLocalDateTimeInput(springAfter.toISOString())).toBe('2026-03-08T03:30');
    const spring = layoutDayEvents(
      [sampleEvent({ startDateTime: springBefore.toISOString(), endDateTime: springAfter.toISOString() })],
      springBefore,
    )[0];
    expect(spring.end - spring.start).toBe(60);
    expect(dayLengthMinutes(springBefore)).toBe(1380);
    const autumn = layoutDayEvents(
      [sampleEvent({ startDateTime: autumnFirst.toISOString(), endDateTime: autumnSecond.toISOString() })],
      autumnFirst,
    )[0];
    expect(autumn.end - autumn.start).toBe(60);
    expect(dayLengthMinutes(autumnFirst)).toBe(1500);
  }
});

test('agenda range covers whole days, so work due earlier today is not dropped', () => {
  const now = new Date(2026, 10, 24, 14, 30);
  const range = getDateRange(now, 'agenda');
  expect(range.start).toEqual(new Date(2026, 10, 24, 0, 0, 0, 0));
  expect(range.end.getDate()).toBe(8);
  expect(range.end.getHours()).toBe(23);
});
