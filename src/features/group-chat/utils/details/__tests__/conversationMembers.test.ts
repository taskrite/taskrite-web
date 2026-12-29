import type { ChatGroup, ChatUserSummary } from '../../../types';
import type { PresenceStatus } from '../../presence/presenceState';
import { filterMembersByName, isGroupCreator, sortMembersByPresence } from '../conversationMembers';

const person = (id: number, username: string, name?: string, surname?: string): ChatUserSummary => ({
  id,
  username,
  name,
  surname,
});
const ayse = person(1, 'ayse', 'Ayşe', 'Demir');
const mert = person(2, 'mert', 'Mert', 'Kaya');
const cem = person(3, 'cem', 'Cem', 'İnce');
const usernames = (members: ChatUserSummary[]) => members.map(member => member.username);

test('members are ordered by presence, then by name', () => {
  const statuses = new Map<string, PresenceStatus>([
    ['mert', 'online'],
    ['cem', 'away'],
    ['ayse', 'away'],
  ]);
  expect(usernames(sortMembersByPresence([cem, ayse, mert], statuses, true))).toEqual(['mert', 'ayse', 'cem']);
});

test('people without a status go last once presence has loaded, and before the offline ones until then', () => {
  const statuses = new Map<string, PresenceStatus>([
    ['mert', 'offline'],
    ['cem', 'busy'],
  ]);
  expect(usernames(sortMembersByPresence([mert, ayse, cem], statuses, false))).toEqual(['cem', 'ayse', 'mert']);
  expect(usernames(sortMembersByPresence([mert, ayse, cem], statuses, true))).toEqual(['cem', 'ayse', 'mert']);
});

test('the filter matches full names and usernames with Turkish letters', () => {
  const members = [ayse, mert, cem];
  expect(filterMembersByName(members, '  ')).toBe(members);
  expect(usernames(filterMembersByName(members, 'İNCE'))).toEqual(['cem']);
  expect(usernames(filterMembersByName(members, 'ayşe demir'))).toEqual(['ayse']);
  expect(filterMembersByName(members, 'yok')).toEqual([]);
});

test('the creator is recognised by user id, or by id when there is no separate user id', () => {
  const group: ChatGroup = { id: 9, name: 'Ekip', createdBy: 5 };
  expect(isGroupCreator(group, { ...ayse, id: 40, userId: 5 })).toBe(true);
  expect(isGroupCreator(group, { ...ayse, id: 5, userId: 6 })).toBe(false);
  expect(isGroupCreator(group, person(5, 'x'))).toBe(true);
});
