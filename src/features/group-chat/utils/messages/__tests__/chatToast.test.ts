import type { ChatGroup, ChatMessage } from '../../../types';
import { deservesToast, isSilenced, toastGroupOf } from '../chatToast';

const me = { userId: 1, username: 'mert' };
const message = (patch: Partial<ChatMessage> = {}): ChatMessage => ({
  id: '12',
  groupId: 7,
  userId: 2,
  username: 'ayse',
  message: 'Merhaba',
  sentAt: '2026-01-01T10:00:00',
  isRead: false,
  ...patch,
});
const group: ChatGroup = { id: 7, name: 'Ekip', isGroup: true };

test('only saved, unread messages of other people raise a toast', () => {
  expect(deservesToast(message(), me)).toBe(true);
  for (const patch of [
    { id: 'client-1' },
    { groupId: 0 },
    { userId: 1 },
    { userId: undefined, username: 'MERT' },
    { isRead: true },
    { message: '{"type":"group_activity","activity":{"action":"group_photo_changed","actorName":"A"}}' },
  ])
    expect(deservesToast(message(patch), me)).toBe(false);
});

test('a muted conversation stays silent unless the message mentions the user', () => {
  const muted = { ...group, isMuted: true };
  expect(isSilenced(group, message(), 'mert')).toBe(false);
  expect(isSilenced(muted, message(), 'mert')).toBe(true);
  expect(isSilenced(muted, message({ message: 'selam @Mert!' }), 'mert')).toBe(false);
  expect(isSilenced(muted, message({ message: 'selam @mertcan' }), 'mert')).toBe(true);
  expect(isSilenced(muted, message({ message: '@axb' }), 'a.b')).toBe(true);
});

test('only group conversations put a group on the toast', () => {
  expect(toastGroupOf({ ...group, isGroup: false })).toBeUndefined();
  expect(toastGroupOf({ ...group, name: '  ', photoUrl: '/p.png' })).toEqual({ name: '', photoUrl: '/p.png' });
});
