import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { ChatGroup, ChatMessage, ChatUserSummary } from '../../types';
import { personName } from './conversationNaming';
import { MAX_PINNED_CONVERSATIONS } from './conversationPins';

const MAX_SEARCH_RESULTS = 8;

const timeOf = (value: string | null | undefined) => parseBusinessTimestamp(value || 0).getTime();

/** The server's count, or the unread messages already loaded when the server gave none. */
export function countUnread(group: ChatGroup, loadedMessages: ChatMessage[], username: string): number {
  if (group.unreadCount !== undefined) return group.unreadCount;
  return loadedMessages.filter(
    message => message.groupId === group.id && message.username !== username && !message.isRead,
  ).length;
}

/** Pinned conversations in the user's order; the ones without an order go last, oldest first. */
export function sortPinnedConversations(groups: ChatGroup[]): ChatGroup[] {
  const orderOf = (group: ChatGroup) => group.pinOrder ?? Number.MAX_SAFE_INTEGER;
  return groups
    .filter(group => group.isPinned)
    .sort((left, right) => orderOf(left) - orderOf(right) || timeOf(left.createdAt) - timeOf(right.createdAt))
    .slice(0, MAX_PINNED_CONVERSATIONS);
}

/** Latest message first. */
export const sortConversations = (groups: ChatGroup[]): ChatGroup[] =>
  [...groups].sort((left, right) => timeOf(right.lastMessageSentAt) - timeOf(left.lastMessageSentAt));

export function findConversations(
  groups: ChatGroup[],
  query: string,
  username: string,
  people: ChatUserSummary[],
): ChatGroup[] {
  if (!query) return [];
  const titleOf = (group: ChatGroup) => {
    if (group.isGroup) return group.name;
    const partner = (group.users ?? []).find(member => member.username !== username);
    const person = partner && people.find(candidate => candidate.username === partner.username);
    return person ? personName(person) : group.name;
  };
  return groups
    .filter(group => `${titleOf(group)} ${group.name}`.toLowerCase().includes(query))
    .slice(0, MAX_SEARCH_RESULTS);
}

/** People matching the search the user has no direct conversation with yet. */
export function findPeopleWithoutChat(
  people: ChatUserSummary[],
  search: string,
  groups: ChatGroup[],
  username: string,
): ChatUserSummary[] {
  const needle = search.toLowerCase();
  const known = new Set(
    groups.filter(group => !group.isGroup).flatMap(group => (group.users ?? []).map(member => member.username)),
  );
  return people
    .filter(person =>
      [person.username, person.name, person.surname].some(value => value?.toLowerCase().includes(needle)),
    )
    .filter(person => person.username !== username && !known.has(person.username))
    .slice(0, MAX_SEARCH_RESULTS);
}
