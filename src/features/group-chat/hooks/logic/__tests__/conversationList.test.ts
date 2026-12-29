import {
  applyMessageToConversations,
  conversationIdentity,
  findConversationOfTwo,
  mergePinnedConversations,
  messageConversationIdentity,
  normalizeConversations,
} from '../conversationList';
import { buildGroup, buildMessage, buildPerson } from './builders';

describe('conversation identity', () => {
  test('is null when no conversation is named', () => {
    expect(conversationIdentity(null)).toBeNull();
    expect(conversationIdentity('  ')).toBeNull();
  });

  test('is the same for a numeric id and its text', () => {
    expect(conversationIdentity(7)).toBe(conversationIdentity(' 7 '));
  });

  test('reads both casings of the group id', () => {
    expect(messageConversationIdentity({ GroupId: 7 } as never)).toBe('group:7');
    expect(messageConversationIdentity(buildMessage({ groupId: 10 }))).toBe('group:10');
  });
});

describe('normalizeConversations', () => {
  test('keeps one record per id, the last one', () => {
    const result = normalizeConversations([buildGroup(1, { name: 'Old' }), buildGroup(1, { name: 'New' })]);
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe('New');
  });

  test('fills missing counters and flags', () => {
    expect(normalizeConversations([buildGroup(1)])[0]).toMatchObject({
      unreadCount: 0,
      isPinned: false,
      pinOrder: null,
      isMuted: false,
      hasMention: false,
    });
  });

  test('leaves absolute photo addresses alone and turns a blank one into none', () => {
    const [absolute, blank] = normalizeConversations([
      buildGroup(1, { photoUrl: 'https://cdn.example/photo.png' }),
      buildGroup(2, { photoUrl: ' ' }),
    ]);
    expect(absolute.photoUrl).toBe('https://cdn.example/photo.png');
    expect(blank.photoUrl).toBeUndefined();
  });
});

test('mergePinnedConversations marks the pinned ones and numbers those without an order', () => {
  const result = mergePinnedConversations(
    [buildGroup(1), buildGroup(2, { isPinned: true }), buildGroup(3)],
    [buildGroup(3), buildGroup(1, { pinOrder: 5 })],
  );
  expect(result.map(group => [group.id, group.isPinned, group.pinOrder])).toEqual([
    [1, true, 5],
    [2, false, null],
    [3, true, 1],
  ]);
});

describe('applyMessageToConversations', () => {
  const groups = [buildGroup(10, { unreadCount: 2, lastMessage: 'before' }), buildGroup(11, { unreadCount: 4 })];

  test('counts an unread message and shows it as the last line', () => {
    const [changed, other] = applyMessageToConversations(groups, buildMessage({ message: 'now' }), {
      countsAsUnread: true,
      isActive: false,
    });
    expect(changed).toMatchObject({ unreadCount: 3, lastMessage: 'now', lastMessageUsername: 'ada' });
    expect(other).toBe(groups[1]);
  });

  test('clears the badge of the open conversation', () => {
    const [changed] = applyMessageToConversations(groups, buildMessage(), { countsAsUnread: false, isActive: true });
    expect(changed.unreadCount).toBe(0);
  });

  test('keeps the last line for a reply that stays in its thread', () => {
    const [changed] = applyMessageToConversations(groups, buildMessage({ threadOnly: true }), {
      countsAsUnread: true,
      isActive: false,
    });
    expect(changed).toMatchObject({ unreadCount: 3, lastMessage: 'before' });
  });
});

test('findConversationOfTwo ignores conversations with more people', () => {
  const [ada, bora, can] = ['ada', 'bora', 'can'].map(username => buildPerson(username));
  const pair = buildGroup(2, { users: [bora, ada] });
  expect(findConversationOfTwo([buildGroup(1, { users: [ada, bora, can] }), pair], 'ada', 'bora')).toBe(pair);
  expect(findConversationOfTwo([pair], 'ada', 'can')).toBeUndefined();
});
