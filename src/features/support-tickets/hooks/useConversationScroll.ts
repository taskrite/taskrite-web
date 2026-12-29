import React from 'react';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { SupportTicket, TicketDetailTab, TicketResponse } from '../types';

/** Closer to the end than this counts as reading the latest message. */
const NEAR_BOTTOM_PX = 120;

function latestResponse(responses: TicketResponse[]): TicketResponse | null {
  return responses.reduce<TicketResponse | null>(
    (last, item) =>
      !last || parseBusinessTimestamp(item.createdAt) >= parseBusinessTimestamp(last.createdAt) ? item : last,
    null,
  );
}

/**
 * Keeps the conversation at its latest message, except while the user is reading older ones: new messages of
 * other people are then only counted, so the text does not move away under the reader.
 */
export function useConversationScroll(ticket: SupportTicket, detailTab: TicketDetailTab, userId?: number | null) {
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const nearBottom = React.useRef(true);
  const seen = React.useRef({ ticketId: ticket.id, tab: detailTab, count: ticket.responses.length });
  const [unseenCount, setUnseenCount] = React.useState(0);

  const scrollToLatest = React.useCallback((smooth = false) => {
    const element = scrollRef.current;
    if (!element) return;
    if (smooth && typeof element.scrollTo === 'function')
      element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
    else element.scrollTop = element.scrollHeight;
    nearBottom.current = true;
    setUnseenCount(0);
  }, []);

  const onScroll = () => {
    const element = scrollRef.current;
    if (!element) return;
    nearBottom.current = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX;
    if (nearBottom.current) setUnseenCount(0);
  };

  React.useEffect(() => {
    if (detailTab !== 'responses') return;
    const previous = seen.current;
    const count = ticket.responses.length;
    const reopened = previous.ticketId !== ticket.id || previous.tab !== 'responses';
    const added = reopened ? 0 : count - previous.count;
    seen.current = { ticketId: ticket.id, tab: detailTab, count };
    const latest = latestResponse(ticket.responses);
    const own = latest != null && userId != null && latest.author.id === userId;
    if (added > 0 && !nearBottom.current && !own) {
      setUnseenCount(value => value + added);
      return;
    }
    const frame = requestAnimationFrame(() => scrollToLatest());
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new message, ticket or tab may move the conversation
  }, [detailTab, ticket.id, ticket.responses.length]);

  React.useEffect(() => {
    if (detailTab === 'responses') return;
    seen.current = { ...seen.current, tab: detailTab };
    setUnseenCount(0);
  }, [detailTab]);

  return { scrollRef, onScroll, scrollToLatest, unseenCount };
}
