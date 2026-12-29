import type { CalendarEventDetail } from '../types';
import { invitationStatusLabel, type CalendarCopy } from './copy';

export type EventActivity = { key: string; title: string; meta: string; time: string; body: string };

/** Answers of the participants and note changes of an event, newest first. */
export function buildEventActivity(event: CalendarEventDetail, copy: CalendarCopy): EventActivity[] {
  const responses = event.participants
    .filter(participant => participant.respondedAt)
    .map(participant => {
      const status = invitationStatusLabel(copy, participant.invitationStatus);
      return {
        key: `participant-${participant.id}`,
        title: `${participant.displayName} ${copy.attendeeResponded} ${status.toLowerCase()}`,
        meta: participant.email || copy.participant,
        time: participant.respondedAt || event.startDateTime,
        body: `${participant.displayName} ${copy.invitationStatusUpdated} ${status}.`,
      };
    });
  const notes = event.notes.map(note => ({
    key: `note-${note.id}`,
    title: copy.meetingNoteUpdated,
    meta: note.authorName,
    time: note.updatedAt,
    body: note.note,
  }));

  return [...responses, ...notes].sort((left, right) => Date.parse(right.time || '') - Date.parse(left.time || ''));
}
