import { findLoadedMessageSearchResults, getMessageGroupingInfo } from '../messagePresentation';
import type { ChatMessage } from '@/features/group-chat/types';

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

const groupingOptions = {
  areSameSender: (left: ChatMessage, right: ChatMessage) => left.userId === right.userId,
  isSameCalendarDay: (left: string, right: string) => new Date(left).toDateString() === new Date(right).toDateString(),
};

describe('group chat message presentation', () => {
  it('groups consecutive messages from the same sender inside the threshold', () => {
    const first = message({ id: '1', sentAt: '2026-01-01T10:00:00Z' });
    const second = message({ id: '2', sentAt: '2026-01-01T10:03:00Z' });
    const third = message({ id: '3', sentAt: '2026-01-01T10:04:00Z' });

    expect(getMessageGroupingInfo(first, second, third, groupingOptions)).toEqual({
      startsGroup: false,
      continuesGroup: true,
      endsGroup: false,
    });
  });

  it('does not group across date boundaries', () => {
    const previous = message({ id: '1', sentAt: new Date(2026, 0, 1, 23, 59).toISOString() });
    const current = message({ id: '2', sentAt: new Date(2026, 0, 2, 0, 1).toISOString() });

    expect(getMessageGroupingInfo(previous, current, null, groupingOptions)).toMatchObject({
      startsGroup: true,
      continuesGroup: false,
    });
  });

  it('does not group different senders or distant messages', () => {
    const previous = message({ id: '1', userId: 1, sentAt: '2026-01-01T10:00:00Z' });
    const differentSender = message({ id: '2', userId: 2, sentAt: '2026-01-01T10:01:00Z' });
    const distant = message({ id: '3', userId: 1, sentAt: '2026-01-01T10:12:00Z' });

    expect(getMessageGroupingInfo(previous, differentSender, null, groupingOptions).continuesGroup).toBe(false);
    expect(getMessageGroupingInfo(previous, distant, null, groupingOptions).continuesGroup).toBe(false);
  });

  it('searches loaded plain text messages and skips structured embeds', () => {
    const results = findLoadedMessageSearchResults(
      [
        message({ id: '1', message: 'Release note looks ready' }),
        message({ id: '2', message: JSON.stringify({ type: 'task', task: { taskId: 1, title: 'Release' } }) }),
        message({ id: '3', message: 'Please review the release ticket' }),
      ],
      'release',
    );

    expect(results.map(item => item.id)).toEqual(['1', '3']);
  });

  it('keeps replies, cards and conversation boundaries visually separate', () => {
    const previous = message({ id: '1' });
    for (const distinct of [
      message({ id: '2', replyToMessageId: 1 }),
      message({ id: '2', groupId: 11 }),
      message({ id: '2', message: JSON.stringify({ type: 'code', code: { language: 'ts', content: 'const a = 1' } }) }),
    ]) {
      expect(getMessageGroupingInfo(previous, distinct, previous, groupingOptions)).toEqual({
        startsGroup: true,
        continuesGroup: false,
        endsGroup: true,
      });
    }
  });
});
