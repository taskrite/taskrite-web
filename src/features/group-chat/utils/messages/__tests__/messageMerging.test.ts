import {
  dedupeMessages,
  findCanonicalMessageMatch,
  isCanonicalChatMessageId,
  mergeCanonicalRefreshMessages,
  mergeMessagesAscending,
} from '../messageMerging';
import type { ChatMessage } from '@/features/group-chat/types';

const compare = {
  areSameSender: (left: ChatMessage, right: ChatMessage) =>
    left.userId === right.userId || left.username === right.username,
  normalizeCompareText: (value: unknown) =>
    String(value || '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase(),
  normalizeCompareUser: (value: unknown) => String(value || '').toLowerCase(),
};

const message = (overrides: Partial<ChatMessage>): ChatMessage => ({
  id: '1',
  groupId: 10,
  username: 'alice',
  userId: 1,
  message: 'hello',
  sentAt: '2026-01-01T10:00:00Z',
  isRead: false,
  ...overrides,
});

describe('group chat message merging', () => {
  it('updates lookup slots after canonical settlement without merging another persisted ID', () => {
    const temp = message({ id: 'local', clientMessageId: 'send-A', sentAt: '2026-01-01T10:00:00Z' });
    const failed = message({
      id: 'failed',
      clientMessageId: 'send-B',
      sentAt: '2026-01-01T10:00:03Z',
      deliveryStatus: 'failed',
    });
    const first = message({ id: '8', clientMessageId: 'send-A', sentAt: '2026-01-01T10:00:01Z' });
    const separate = message({ id: '9', clientMessageId: 'send-A', sentAt: '2026-01-01T10:00:02Z' });
    const duplicate = {
      ...first,
      isRead: true,
      reactions: [{ emoji: '👍', users: ['alice'] }],
    } as unknown as ChatMessage;
    const result = dedupeMessages([temp, first, separate, failed, duplicate], compare);
    expect(result.map(row => row.id)).toEqual(['8', '9', 'failed']);
    expect(result[0]).toMatchObject({ isRead: true, reactions: duplicate.reactions });
    expect(result[2]).toBe(failed);
  });
  it('recognizes canonical backend ids', () => {
    expect(isCanonicalChatMessageId('42')).toBe(true);
    expect(isCanonicalChatMessageId('tmp-1')).toBe(false);
    expect(isCanonicalChatMessageId('0')).toBe(false);
  });

  it('merges messages by id and sorts ascending', () => {
    const result = mergeMessagesAscending(
      [message({ id: '2', sentAt: '2026-01-01T10:02:00Z' })],
      [message({ id: '1', sentAt: '2026-01-01T10:01:00Z' })],
    );

    expect(result.map(item => item.id)).toEqual(['1', '2']);
  });

  it('dedupes optimistic and canonical versions of the same message', () => {
    const result = dedupeMessages(
      [
        message({ id: 'client-1', clientMessageId: 'client-1', sentAt: '2026-01-01T10:00:00Z' }) as ChatMessage & {
          isTemp: true;
        },
        message({ id: '9', clientMessageId: 'client-1', sentAt: '2026-01-01T10:00:01Z', isRead: true }),
      ],
      compare,
    );

    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ id: '9', clientMessageId: 'client-1', isRead: true });
  });

  it('drops settled optimistic messages during canonical refresh', () => {
    const result = mergeCanonicalRefreshMessages(
      [message({ id: 'client-1', clientMessageId: 'client-1' }) as ChatMessage & { isTemp: true }],
      [message({ id: '15', clientMessageId: 'client-1', isRead: true })],
      compare,
      'client-1',
    );

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('15');
  });

  it('finds canonical matches by sender, message and nearby timestamp', () => {
    const candidate = message({ id: '20', sentAt: '2026-01-01T10:00:20Z' });
    expect(
      findCanonicalMessageMatch(message({ id: 'client-1', sentAt: '2026-01-01T10:00:00Z' }), [candidate], compare),
    ).toBe(candidate);
  });
});

describe('durable refresh identity', () => {
  const optimistic = (key: string | undefined, overrides: Partial<ChatMessage> = {}) => ({
    ...message({ id: `temp-${key}`, clientMessageId: key, deliveryStatus: 'failed', ...overrides }),
    isTemp: true,
  });

  it.each([
    ['same timestamp', '2026-01-01T10:00:00Z', undefined],
    ['nearby timestamp', '2026-01-01T10:00:06Z', undefined],
    ['same reply', '2026-01-01T10:00:06Z', 11],
  ] as const)('retains a failed intent when another canonical intent has %s', (_, sentAt, replyToMessageId) => {
    const failed = optimistic('two', { sentAt, replyToMessageId });
    const canonical = message({ id: '9', clientMessageId: 'one', replyToMessageId });
    const result = mergeCanonicalRefreshMessages([failed], [canonical], compare);
    expect(result).toHaveLength(2);
    expect(result).toEqual(expect.arrayContaining([canonical, failed]));
  });

  it.each([undefined, null, ''])('keeps a keyed failure against a legacy canonical row with key %s', missing => {
    const failed = optimistic('failed', { sentAt: '2026-01-01T10:00:06Z' });
    const legacy = message({ id: '9', clientMessageId: missing as string | undefined });
    expect(mergeCanonicalRefreshMessages([failed], [legacy], compare)).toEqual([legacy, failed]);
    expect(dedupeMessages([legacy, failed], compare)).toEqual([legacy, failed]);
    expect(findCanonicalMessageMatch(failed, [legacy], compare)).toBeNull();
  });

  it('keeps a keyless legacy match and canonical ordering', () => {
    const legacy = optimistic(undefined);
    const canonical = message({ id: '11' });
    const earlier = message({ id: '4' });
    expect(mergeCanonicalRefreshMessages([legacy, earlier], [canonical], compare)).toEqual([earlier, canonical]);
  });

  it('settles exactly one pending intent despite broadcast, later HTTP and duplicate refresh', () => {
    const pending = optimistic('send', { deliveryStatus: 'sending' });
    const failed = optimistic('other', { sentAt: '2026-01-01T10:00:06Z' });
    const canonical = message({ id: '9', clientMessageId: 'send', message: 'canonical content', isRead: true });
    const broadcast = dedupeMessages([pending, failed, canonical], compare);
    expect(broadcast).toEqual([expect.objectContaining({ id: '9', clientMessageId: 'send', isRead: true }), failed]);
    expect(mergeCanonicalRefreshMessages(broadcast, [canonical, canonical], compare, 'send')).toEqual([
      canonical,
      failed,
    ]);
  });

  it('retains a failed same-key row when a canonical update belongs to another conversation', () => {
    const failed = optimistic('shared', { sentAt: '2026-01-01T10:00:06Z' });
    const canonical = message({ id: '9', clientMessageId: 'shared', groupId: 99 });
    expect(mergeCanonicalRefreshMessages([failed], [canonical], compare)).toEqual([canonical, failed]);
  });

  it('keeps the local retry row when reconnect replaces the server page for the same conversation', () => {
    const failed = optimistic('other', { sentAt: '2026-01-01T10:00:06Z' });
    const replaced = message({ id: '3', clientMessageId: 'old-page' });
    const canonical = message({ id: '9', clientMessageId: 'sent' });
    const b = message({ id: '12', groupId: 20 });
    const replacePage = (previous: ChatMessage[], page: ChatMessage[]) =>
      mergeCanonicalRefreshMessages(previous, page, compare, undefined, { replacePage: true });

    expect(replacePage([], [b])).toEqual([b]);
    expect(replacePage([replaced, failed], [canonical])).toEqual([canonical, failed]);
  });
});
