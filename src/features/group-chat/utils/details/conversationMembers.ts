import { foldCase } from '@/lib/format/localeFormatting';
import type { ChatGroup, ChatUserSummary } from '../../types';
import { displayNameOf } from '../chatUserUtils';
import { resolvePresence, type PresenceStatus } from '../presence/presenceState';

const PRESENCE_RANK: Record<PresenceStatus, number> = {
  online: 0,
  inCall: 1,
  busy: 2,
  away: 3,
  unknown: 4,
  offline: 5,
};

/** Reachable people first, then by name. */
export function sortMembersByPresence(
  members: ChatUserSummary[],
  statuses: ReadonlyMap<string, PresenceStatus>,
  hydrated: boolean,
): ChatUserSummary[] {
  const rank = (member: ChatUserSummary) => PRESENCE_RANK[resolvePresence(statuses, member.username, hydrated)];
  return [...members].sort((a, b) => rank(a) - rank(b) || displayNameOf(a).localeCompare(displayNameOf(b), 'tr'));
}

export function filterMembersByName(members: ChatUserSummary[], search: string): ChatUserSummary[] {
  const query = foldCase(search.trim());
  if (!query) return members;
  return members.filter(member => foldCase(`${displayNameOf(member)} ${member.username}`).includes(query));
}

export const isGroupCreator = (group: ChatGroup, member: ChatUserSummary) =>
  group.createdBy === (member.userId ?? member.id);
