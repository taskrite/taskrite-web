import type { CalendarEventDetail, CalendarParticipant } from '../../types';
import { buildCalendarCopy } from '../copy';
import { buildEventActivity } from '../eventActivity';

const copy = buildCalendarCopy('en');
const participant = (id: number, respondedAt: string | null): CalendarParticipant => ({
  id,
  userId: id,
  displayName: `Person ${id}`,
  invitationStatus: 'Accepted',
  isOrganizer: false,
  respondedAt,
});

it('lists answers and note changes newest first and skips open invitations', () => {
  const event = {
    startDateTime: '2026-11-18T09:00:00',
    participants: [participant(1, '2026-11-16T10:00:00'), participant(2, null)],
    notes: [
      {
        id: 5,
        authorUserId: 1,
        authorName: 'Ada',
        note: 'Bring the figures',
        createdAt: '2026-11-15T10:00:00',
        updatedAt: '2026-11-17T10:00:00',
      },
    ],
  } as unknown as CalendarEventDetail;

  const activity = buildEventActivity(event, copy);

  expect(activity.map(entry => entry.key)).toEqual(['note-5', 'participant-1']);
  expect(activity[0]).toMatchObject({ meta: 'Ada', body: 'Bring the figures' });
  expect(activity[1].meta).toBe(copy.participant);
  expect(activity[1].body).toContain('Person 1');
});
