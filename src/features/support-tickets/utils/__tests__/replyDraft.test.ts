import { ApiError } from '@/lib/api/apiErrors';
import {
  EMPTY_REPLY,
  readStoredReply,
  replyIntentFor,
  replyResultFromError,
  settleReply,
  storeReply,
} from '../replyDraft';

beforeAll(() =>
  Object.defineProperty(globalThis, 'crypto', { configurable: true, value: jest.requireActual('crypto').webcrypto }),
);
beforeEach(() => sessionStorage.clear());

test('a stored draft is capped and removed when emptied', () => {
  storeReply('ws:9', 'x'.repeat(20_001));
  expect(readStoredReply('ws:9')).toHaveLength(20_000);
  expect(sessionStorage.getItem('taskrite:support-reply-draft:ws:9')).not.toBeNull();
  storeReply('ws:9', '');
  expect(sessionStorage.getItem('taskrite:support-reply-draft:ws:9')).toBeNull();
  expect(readStoredReply('ws:9')).toBe('');
});

test('the receipt key is reused for the same text and replaced after an edit', () => {
  const draft = { ...EMPTY_REPLY, text: 'Hello', revision: 1 };
  const first = replyIntentFor(draft, 'Hello', true);
  expect(first.key).toMatch(/^[0-9a-f-]{36}$/);
  expect(replyIntentFor({ ...draft, intent: first }, 'Hello', true)).toBe(first);
  expect(replyIntentFor({ ...draft, revision: 2, intent: first }, 'Hello', true).key).not.toBe(first.key);
  expect(replyIntentFor(draft, 'Hello', false).key).toBeUndefined();
});

test.each([
  [new TypeError('Failed to fetch'), 'unknown'],
  [new DOMException('', 'TimeoutError'), 'unknown'],
  [new ApiError(408), 'unknown'],
  [new ApiError(503), 'unknown'],
  [new ApiError(400), 'error'],
  [new ApiError(403), 'error'],
])('classifies %p as %s', (error, kind) => {
  expect(replyResultFromError(error, 'en').kind).toBe(kind);
});

test('an acknowledgement clears only the text that was sent', () => {
  const intent = { revision: 1, content: 'Sent', key: 'k' };
  const sending = { text: 'Sent', revision: 1, sending: true, intent };
  expect(settleReply(sending, 1, { kind: 'sent' })).toEqual({
    text: '',
    revision: 1,
    sending: false,
    intent: undefined,
    result: { kind: 'sent' },
  });
  expect(settleReply({ ...sending, text: 'Newer', revision: 2 }, 1, { kind: 'sent' })).toMatchObject({ text: 'Newer' });
  expect(settleReply(sending, 1, { kind: 'unknown' })).toMatchObject({ text: 'Sent', intent, sending: false });
});
