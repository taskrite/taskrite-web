import { dedupeMessages, findCanonicalMessageMatch } from '../messageMerging';
import type { ChatMessage } from '@/features/group-chat/types';
const comparison = {
  areSameSender: (a: ChatMessage, b: ChatMessage) => a.userId === b.userId,
  normalizeCompareText: (value: unknown) => String(value).trim().toLowerCase(),
};
const first = {
  id: '1',
  groupId: 10,
  userId: 1,
  username: 'alice',
  message: 'identical',
  sentAt: '2026-10-24T10:00:00Z',
  isRead: false,
  clientMessageId: 'intent',
} as ChatMessage;
test('two canonical identities remain visible despite identical nearby text', () => {
  expect(dedupeMessages([first, { ...first, id: '2', clientMessageId: 'other' }], comparison)).toHaveLength(2);
});
test('two persisted retries are not hidden as a server durability guarantee', () => {
  expect(dedupeMessages([first, { ...first, id: '2' }], comparison)).toHaveLength(2);
});
test('an optimistic client key is sender scoped', () => {
  expect(
    dedupeMessages(
      [
        { ...first, id: 'temp' },
        { ...first, id: '2', userId: 2, username: 'bob' },
      ],
      comparison,
    ),
  ).toHaveLength(2);
});
test('distinct optimistic intents do not fall through to text matching', () => {
  expect(
    dedupeMessages(
      [
        { ...first, id: 'temp' },
        { ...first, id: 'temp2', clientMessageId: 'other' },
      ],
      comparison,
    ),
  ).toHaveLength(2);
});
test('the same client key cannot cross conversation scope', () => {
  expect(
    dedupeMessages(
      [
        { ...first, id: 'temp' },
        { ...first, id: '2', groupId: 20 },
      ],
      comparison,
    ),
  ).toHaveLength(2);
});
test('canonical fallback does not match another explicit intent or conversation', () => {
  const optimistic = { ...first, id: 'temp' };
  expect(findCanonicalMessageMatch(optimistic, [{ ...first, clientMessageId: 'other' }], comparison)).toBeNull();
  expect(findCanonicalMessageMatch(optimistic, [{ ...first, groupId: 20 }], comparison)).toBeNull();
});
