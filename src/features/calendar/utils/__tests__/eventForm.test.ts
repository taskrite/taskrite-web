import type { CalendarEventDetail } from '../../types';
import { eventFormFrom, newEventForm, plannedStartOn } from '../eventForm';

describe('newEventForm', () => {
  it('plans one hour from the given start', () => {
    const form = newEventForm(4, new Date(2026, 10, 18, 14, 30));

    expect(form).toMatchObject({
      productId: 4,
      startDateTime: '2026-11-18T14:30',
      endDateTime: '2026-11-18T15:30',
      visibility: 'Private',
    });
  });

  it('leaves the time open without a start', () => {
    expect(newEventForm(null)).toMatchObject({ productId: 0, startDateTime: '', endDateTime: '' });
  });
});

describe('eventFormFrom', () => {
  const event = {
    productId: 4,
    title: 'Planning',
    startDateTime: '2026-11-18T09:00:00',
    endDateTime: '2026-11-18T10:00:00',
    allDay: false,
    eventType: 'Meeting',
    visibility: 'Team',
    participants: [
      { userId: 7, isOrganizer: true },
      { userId: 8, isOrganizer: false },
    ],
  } as unknown as CalendarEventDetail;

  it('does not offer the organizer as a removable participant', () => {
    expect(eventFormFrom(event).participantUserIds).toEqual([8]);
  });

  it('keeps a reminder of zero minutes and fills in missing values', () => {
    expect(eventFormFrom({ ...event, reminderMinutes: 0 }).reminderMinutes).toBe(0);
    expect(eventFormFrom(event)).toMatchObject({ reminderMinutes: 15, priority: 'Medium', status: 'Planned' });
  });
});

describe('plannedStartOn', () => {
  it('moves midnight to the start of the working day and keeps every other time', () => {
    const midnight = new Date(2026, 10, 18);

    expect(plannedStartOn(midnight)).toEqual(new Date(2026, 10, 18, 9));
    expect(midnight).toEqual(new Date(2026, 10, 18));
    expect(plannedStartOn(new Date(2026, 10, 18, 0, 30))).toEqual(new Date(2026, 10, 18, 0, 30));
  });
});
