import { authFetch } from '@/lib/api/apiClient';
import type { CalendarEventPayload, CalendarFilter } from '../../types';
import { createCalendarEvent, fetchCalendarEvents, updateCalendarEvent } from '../calendarApi';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

const fetchMock = authFetch as jest.Mock;
const sentBody = () => JSON.parse(fetchMock.mock.calls[0][1].body);
const plan = (allDay: boolean) =>
  ({
    title: 'Plan',
    allDay,
    startDateTime: '2026-11-04T09:00',
    endDateTime: '2026-11-04T10:00',
  }) as CalendarEventPayload;

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({ ok: true, json: async () => [] });
});

test('an event with a time is sent as the moment it takes place', async () => {
  await createCalendarEvent(plan(false));
  expect(sentBody()).toMatchObject({
    startDateTime: new Date(2026, 10, 4, 9).toISOString(),
    endDateTime: new Date(2026, 10, 4, 10).toISOString(),
  });
});

test('an all-day event keeps its calendar days', async () => {
  await updateCalendarEvent(7, plan(true));
  expect(sentBody()).toMatchObject({ startDateTime: '2026-11-04T09:00', endDateTime: '2026-11-04T10:00' });
});

test('the schedule is asked for in the time zone of the browser', async () => {
  await fetchCalendarEvents({ productId: 3 } as CalendarFilter);
  const query = new URL(fetchMock.mock.calls[0][0], 'http://localhost').searchParams;
  expect(query.get('timeZone')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
});
