import type { TicketResponse } from '../../types';
import { continuesPrevious, isInternalNote, visibleContent } from '../conversation';

const response = (overrides: Partial<TicketResponse> = {}): TicketResponse => ({
  id: 1,
  content: 'Hello',
  author: { id: 7, name: 'Ada', department: 'IT' },
  createdAt: '2026-11-20T10:00:00Z',
  origin: 'human',
  attachments: [],
  ...overrides,
});

test('the internal note marker is recognised and never shown', () => {
  const note = response({ content: '[[INTERNAL_NOTE]] Check the logs ' });
  expect(isInternalNote(note)).toBe(true);
  expect(visibleContent(note)).toBe('Check the logs');
  expect(visibleContent(response())).toBe('Hello');
});

test('a message continues the previous one of the same person for five minutes', () => {
  expect(continuesPrevious(response({ createdAt: '2026-11-20T10:05:00Z' }), response())).toBe(true);
  expect(continuesPrevious(response({ createdAt: '2026-11-20T10:05:01Z' }), response())).toBe(false);
  expect(continuesPrevious(response())).toBe(false);
});

test('other people, unknown authors, automation and notes start a new block', () => {
  const other = { id: 8, name: 'Eda', department: 'IT' };
  const unknown = { id: 0, name: 'Unknown', department: '' };
  expect(continuesPrevious(response({ author: other }), response())).toBe(false);
  expect(continuesPrevious(response({ author: unknown }), response({ author: unknown }))).toBe(false);
  expect(continuesPrevious(response({ origin: 'automation' }), response())).toBe(false);
  expect(continuesPrevious(response({ content: '[[INTERNAL_NOTE]] x' }), response())).toBe(false);
});
