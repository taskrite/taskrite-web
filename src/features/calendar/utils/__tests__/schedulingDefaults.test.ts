import { moveStartKeepingDuration, nextPlanningSlot, validateCalendarPlan } from '../scheduling';
import type { CalendarEventPayload } from '../../types';

const plan = (overrides: Partial<CalendarEventPayload> = {}): CalendarEventPayload => ({
  productId: 1,
  title: 'Planlama',
  description: '',
  startDateTime: '2026-11-30T14:00',
  endDateTime: '2026-11-30T15:00',
  allDay: false,
  eventType: 'Meeting',
  visibility: 'Private',
  relatedTaskId: null,
  location: '',
  meetingUrl: '',
  participantUserIds: [],
  reminderMinutes: 15,
  color: '#2563eb',
  priority: 'Medium',
  status: 'Planned',
  departmentId: null,
  recurrenceRule: '',
  ...overrides,
});

test('a new plan starts on the next half hour inside working hours, never in the middle of the night', () => {
  expect(nextPlanningSlot(new Date(2026, 10, 29, 5, 12))).toEqual(new Date(2026, 10, 29, 9, 0));
  expect(nextPlanningSlot(new Date(2026, 10, 29, 10, 5))).toEqual(new Date(2026, 10, 29, 10, 30));
  expect(nextPlanningSlot(new Date(2026, 10, 29, 10, 20))).toEqual(new Date(2026, 10, 29, 11, 0));
  expect(nextPlanningSlot(new Date(2026, 10, 29, 19, 40))).toEqual(new Date(2026, 10, 30, 9, 0));
});

test('moving the start keeps the duration and minute precision', () => {
  expect(
    moveStartKeepingDuration(
      { startDateTime: '2026-11-30T05:00', endDateTime: '2026-11-30T06:30' },
      '2026-11-30T14:00',
    ),
  ).toEqual({ startDateTime: '2026-11-30T14:00', endDateTime: '2026-11-30T15:30' });
  expect(moveStartKeepingDuration({ startDateTime: '', endDateTime: '' }, '2026-11-30T14:00').endDateTime).toBe(
    '2026-11-30T15:00',
  );
});

test('a reminder that would fire in the past is a field error, not a server round-trip', () => {
  const now = new Date(2026, 10, 30, 13, 50);
  expect(validateCalendarPlan(plan(), now).reminderMinutes).toBe('reminderPast');
  expect(validateCalendarPlan(plan({ reminderMinutes: 5 }), now).reminderMinutes).toBeUndefined();
  expect(validateCalendarPlan(plan({ reminderMinutes: 0 }), now).reminderMinutes).toBeUndefined();
  expect(validateCalendarPlan(plan({ allDay: true }), now).reminderMinutes).toBeUndefined();
});
