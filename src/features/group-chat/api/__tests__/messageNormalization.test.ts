import { normalizeChatMessage, normalizeSignalRReaction } from '../messageNormalization';

describe('group chat message normalization', () => {
  it('normalizes pascal-case backend messages', () => {
    const message = normalizeChatMessage(
      {
        Id: 42,
        GroupId: '8',
        ClientMessageId: 'client-1',
        UserId: '17',
        Username: 'alice',
        Name: 'Alice',
        Surname: 'Doe',
        Message: 'Hello',
        SentAt: '2026-01-01T10:00:00Z',
        IsRead: true,
        ReplyToMessageId: '12',
        Reactions: [{ Emoji: '👍', Count: 2, Users: ['alice', 7], HasReacted: true }],
      },
      { resolveAvatarUrl: () => '/avatar.png' },
    );

    expect(message).toMatchObject({
      id: '42',
      groupId: 8,
      clientMessageId: 'client-1',
      userId: 17,
      username: 'alice',
      avatarUrl: '/avatar.png',
      message: 'Hello',
      isRead: true,
      replyToMessageId: 12,
      reactions: [{ emoji: '👍', count: 2, users: ['alice', '7'], hasReacted: true }],
    });
  });

  it('marks temporary messages as sending by default', () => {
    expect(normalizeChatMessage({ id: 'tmp', isTemp: true }).deliveryStatus).toBe('sending');
  });

  it('normalizes SignalR reaction updates', () => {
    expect(normalizeSignalRReaction({ MessageId: 5, Emoji: '✅', Username: 'bob', Action: 'ADD' })).toEqual({
      messageId: '5',
      emoji: '✅',
      username: 'bob',
      action: 'add',
    });
  });
});
