import {
  countUnread,
  findConversations,
  findPeopleWithoutChat,
  sortConversations,
  sortPinnedConversations,
} from '../conversationSidebar';
import { buildGroup, buildMessage, buildPerson } from './builders';

const idsOf = (groups: Array<{ id: number }>) => groups.map(group => group.id);

describe('countUnread', () => {
  const loaded = [
    buildMessage({ id: '1' }),
    buildMessage({ id: '2', isRead: true }),
    buildMessage({ id: '3', username: 'me' }),
    buildMessage({ id: '4', groupId: 99 }),
  ];

  test('trusts the count of the server, zero included', () => {
    expect(countUnread(buildGroup(10, { unreadCount: 0 }), loaded, 'me')).toBe(0);
  });

  test('counts unread messages of others when the server gave no count', () => {
    expect(countUnread(buildGroup(10), loaded, 'me')).toBe(1);
  });
});

test('pinned conversations follow the pin order and stop at seven', () => {
  const groups = Array.from({ length: 9 }, (_, index) => buildGroup(index, { isPinned: true, pinOrder: 9 - index }));
  expect(idsOf(sortPinnedConversations([buildGroup(50), ...groups]))).toEqual([8, 7, 6, 5, 4, 3, 2]);
});

test('conversations are sorted by their latest message without changing the input', () => {
  const groups = [
    buildGroup(1, { lastMessageSentAt: '2026-06-01T10:00:00Z' }),
    buildGroup(2),
    buildGroup(3, { lastMessageSentAt: '2026-06-02T10:00:00Z' }),
  ];
  expect(idsOf(sortConversations(groups))).toEqual([3, 1, 2]);
  expect(idsOf(groups)).toEqual([1, 2, 3]);
});

describe('search', () => {
  const ada = buildPerson('ada', { name: 'Ada', surname: 'Kaya' });
  const bora = buildPerson('bora', { name: 'Bora' });
  const me = buildPerson('me', { name: 'Kaya' });
  const direct = buildGroup(1, { isGroup: false, name: 'direct-1', users: [me, ada] });
  const channel = buildGroup(2, { name: 'Kaya project', users: [me, bora] });

  test('finds direct conversations by the name of the partner', () => {
    expect(idsOf(findConversations([direct, channel], 'ada', 'me', [ada, bora]))).toEqual([1]);
    expect(findConversations([direct], '', 'me', [ada])).toEqual([]);
  });

  test('offers people only while they have no direct conversation, never the reader', () => {
    expect(findPeopleWithoutChat([ada, bora, me], 'KAYA', [channel], 'me')).toEqual([ada]);
    expect(findPeopleWithoutChat([ada, bora, me], 'kaya', [direct], 'me')).toEqual([]);
  });
});
