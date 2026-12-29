import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { TicketResponse } from '../types';

/** Notes written before internal notes had their own field carry this prefix in the text. */
const INTERNAL_NOTE_PREFIX = '[[INTERNAL_NOTE]]';
const CONTINUATION_WINDOW_MS = 5 * 60_000;

export const isInternalNote = ({ content }: TicketResponse) => content.startsWith(INTERNAL_NOTE_PREFIX);

export function visibleContent(response: TicketResponse): string {
  return isInternalNote(response) ? response.content.replace(INTERNAL_NOTE_PREFIX, '').trim() : response.content;
}

const isHuman = ({ origin }: TicketResponse) => (origin ?? 'human') === 'human';
const sentAt = ({ createdAt }: TicketResponse) => parseBusinessTimestamp(createdAt).getTime();

/** Messages one person sends within a few minutes read as one; notes and replies are never merged. */
export function continuesPrevious(response: TicketResponse, previous?: TicketResponse): boolean {
  if (!previous || !isHuman(response) || !isHuman(previous)) return false;
  return (
    response.author.id > 0 &&
    previous.author.id === response.author.id &&
    isInternalNote(previous) === isInternalNote(response) &&
    sentAt(response) - sentAt(previous) <= CONTINUATION_WINDOW_MS
  );
}
