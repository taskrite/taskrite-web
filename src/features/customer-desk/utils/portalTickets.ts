import { foldCase } from '@/lib/format/localeFormatting';
import type { CustomerPortalTicket, CustomerTicketPortalSession } from '../types';
import { isDone } from './deskModel';

export type PortalTicketFilter = 'all' | 'open' | 'resolved';

/** Shorter codes would match nearly every reference. */
const MIN_REFERENCE_SEARCH = 3;

/** True while only the latest messages of a ticket are loaded. */
export function isWindowed(ticket: CustomerPortalTicket) {
  return ticket.messages.length < (ticket.messageCount ?? 0);
}

export function publicMessageCount(ticket: CustomerPortalTicket) {
  // While only the latest messages are loaded, the server count is the closest figure for the whole conversation.
  if (isWindowed(ticket)) return ticket.messageCount;
  return ticket.messages.filter(message => message.senderType !== 'system').length;
}

/** Position of the latest team reply. Message keys are positions in the append-only public conversation. */
export function teamReplyMarker(ticket: CustomerPortalTicket) {
  let latest = 0;
  for (const message of ticket.messages)
    if (message.senderType === 'operations') latest = Math.max(latest, Number(message.key) || 0);
  return latest;
}

/** Keeps an already loaded full conversation when a refresh brings only the latest window (keys are positions). */
export function mergeConversation(
  previous: CustomerPortalTicket | undefined,
  next: CustomerPortalTicket,
): CustomerPortalTicket {
  if (!previous || previous.messages.length <= next.messages.length) return next;
  const byKey = new Map(previous.messages.map(message => [message.key, message]));
  for (const message of next.messages) byKey.set(message.key, message);
  return { ...next, messages: [...byKey.values()].sort((a, b) => Number(a.key) - Number(b.key)) };
}

/** Applies a refreshed session without losing the conversations that were loaded in full. */
export function mergeSession(
  current: CustomerTicketPortalSession | null,
  next: CustomerTicketPortalSession,
): CustomerTicketPortalSession {
  if (!current) return next;
  const loaded = new Map(current.tickets.map(ticket => [ticket.key, ticket]));
  return { ...next, tickets: next.tickets.map(ticket => mergeConversation(loaded.get(ticket.key), ticket)) };
}

/** Replaces the ticket with the same key; a new one goes on top. */
export function upsertTicket(tickets: CustomerPortalTicket[], updated: CustomerPortalTicket) {
  return tickets.some(ticket => ticket.key === updated.key)
    ? tickets.map(ticket => (ticket.key === updated.key ? updated : ticket))
    : [updated, ...tickets];
}

export function countTickets(tickets: CustomerPortalTicket[]) {
  const resolved = tickets.filter(ticket => isDone(ticket.status)).length;
  return {
    open: tickets.length - resolved,
    waiting: tickets.filter(ticket => ticket.status === 'waiting-on-customer').length,
    resolved,
  };
}

const compactCode = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');

/** Searches subject and description, and the reference code with or without its dashes. */
export function filterTickets(tickets: CustomerPortalTicket[], filter: PortalTicketFilter, search: string) {
  const term = foldCase(search.trim());
  const code = compactCode(search);
  return tickets.filter(ticket => {
    if (filter !== 'all' && isDone(ticket.status) !== (filter === 'resolved')) return false;
    if (!term) return true;
    return (
      foldCase(ticket.subject).includes(term) ||
      foldCase(ticket.description).includes(term) ||
      (code.length >= MIN_REFERENCE_SEARCH && compactCode(ticket.reference ?? '').includes(code))
    );
  });
}
