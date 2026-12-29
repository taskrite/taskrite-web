import type { CustomerPortalMessage, CustomerPortalTicket } from '../../types';
import {
  countTickets,
  filterTickets,
  mergeSession,
  publicMessageCount,
  teamReplyMarker,
  upsertTicket,
} from '../portalTickets';

const message = (key: string, patch: Partial<CustomerPortalMessage> = {}): CustomerPortalMessage => ({
  key,
  senderType: 'customer',
  senderName: 'Jane',
  messageBody: key,
  createdAt: '2026-11-20T10:00:00Z',
  ...patch,
});
const ticket = (key: string, patch: Partial<CustomerPortalTicket> = {}): CustomerPortalTicket => ({
  key,
  reference: `CT-${key}`,
  subject: 'Invoice mismatch',
  description: 'The total is wrong',
  status: 'open',
  priority: 'medium',
  createdAt: '2026-11-20T10:00:00Z',
  messageCount: 0,
  messages: [],
  ...patch,
});
const customer = { companyName: 'Acme', contactName: 'Jane', contactEmail: 'jane@example.invalid' };
const keys = (tickets: CustomerPortalTicket[]) => tickets.map(item => item.key);

const open = ticket('7KQ2-M9XD');
const waiting = ticket('AAAA-0001', { status: 'waiting-on-customer', subject: 'İade talebi' });
const closed = ticket('BBBB-0002', { status: 'closed' });
const tickets = [open, waiting, closed];

test('counts and filters treat resolved and closed requests alike', () => {
  expect(countTickets(tickets)).toEqual({ open: 2, waiting: 1, resolved: 1 });
  expect(filterTickets(tickets, 'all', '')).toEqual(tickets);
  expect(filterTickets(tickets, 'open', '')).toEqual([open, waiting]);
  expect(filterTickets(tickets, 'resolved', '')).toEqual([closed]);
});

test('search finds Turkish text and codes typed with or without dashes', () => {
  expect(filterTickets(tickets, 'all', 'iade')).toEqual([waiting]);
  expect(filterTickets(tickets, 'all', 'invoice').map(item => item.subject)).toContain('Invoice mismatch');
  expect(filterTickets(tickets, 'all', '7kq2m9')).toEqual([open]);
  expect(filterTickets(tickets, 'all', 'CT-BBBB')).toEqual([closed]);
  expect(filterTickets(tickets, 'all', '7k')).toEqual([]);
});

test('system events are not counted, and a windowed ticket shows the server count', () => {
  const messages = [message('1'), message('2', { senderType: 'system' })];
  expect(publicMessageCount(ticket('A', { messages, messageCount: 1 }))).toBe(1);
  expect(publicMessageCount(ticket('A', { messages, messageCount: 9 }))).toBe(9);
});

test('the marker is the position of the last team reply', () => {
  const messages = [message('2', { senderType: 'operations' }), message('10', { senderType: 'operations' })];
  expect(teamReplyMarker(ticket('A', { messages: [...messages, message('11')] }))).toBe(10);
  expect(teamReplyMarker(ticket('A'))).toBe(0);
});

test('a refresh keeps full conversations and drops tickets the server no longer returns', () => {
  const full = ticket('A', { messages: [message('1'), message('2')] });
  const merged = mergeSession(
    { customer, tickets: [full, ticket('B')] },
    { customer, tickets: [ticket('A', { status: 'resolved', messages: [message('2')] })] },
  );
  expect(keys(merged.tickets)).toEqual(['A']);
  expect(merged.tickets[0].status).toBe('resolved');
  expect(merged.tickets[0].messages).toHaveLength(2);
});

test('an updated ticket keeps its place, a new one goes on top', () => {
  expect(keys(upsertTicket([ticket('A'), ticket('B')], ticket('B')))).toEqual(['A', 'B']);
  expect(keys(upsertTicket([ticket('A')], ticket('C')))).toEqual(['C', 'A']);
});
