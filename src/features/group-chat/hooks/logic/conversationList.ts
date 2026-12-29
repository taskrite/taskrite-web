import API_URLS from '@/config/apiConfig';
import type { ChatGroup, ChatMessage, RawChatMessage } from '../../types';

/** Key of a conversation's message bucket, or null when the value names no conversation. */
export function conversationIdentity(groupId: unknown): string | null {
  if (groupId === undefined || groupId === null) return null;
  const normalized = String(groupId).trim();
  return normalized ? `group:${normalized}` : null;
}

export function messageConversationIdentity(message: Partial<ChatMessage> | RawChatMessage): string | null {
  const source = message as RawChatMessage;
  return conversationIdentity(source.groupId ?? source.GroupId);
}

function resolveGroupPhotoUrl(photoUrl?: string | null): string | undefined {
  const value = String(photoUrl || '').trim();
  if (!value) return undefined;
  if (/^https?:\/\//i.test(value) || value.startsWith('blob:') || value.startsWith('data:')) return value;
  const cdnFile = value.match(/\/api\/cdn\/file\/(\d+)/i);
  return cdnFile ? API_URLS.cdnFileServe(Number(cdnFile[1])) : value;
}

const optionalNumber = (value: number | null | undefined) =>
  value === undefined || value === null ? undefined : Number(value);

function normalizeConversation(group: ChatGroup): ChatGroup {
  const pinOrder = optionalNumber(group.pinOrder);
  return {
    ...group,
    photoUrl: resolveGroupPhotoUrl(group.photoUrl),
    unreadCount: Number(group.unreadCount ?? 0),
    isPinned: Boolean(group.isPinned),
    pinOrder: pinOrder === undefined || Number.isNaN(pinOrder) ? null : pinOrder,
    hasMention: Boolean(group.hasMention),
    isMuted: Boolean(group.isMuted),
    memberCount: optionalNumber(group.memberCount),
    onlineCount: optionalNumber(group.onlineCount),
  };
}

/** Normalized conversations, one per id; the last record with an id wins. */
export function normalizeConversations(items: ChatGroup[]): ChatGroup[] {
  const byId = new Map<number, ChatGroup>();
  items.forEach(item => byId.set(item.id, normalizeConversation(item)));
  return Array.from(byId.values());
}

export const patchConversationIn = (groups: ChatGroup[], id: number, patch: Partial<ChatGroup>): ChatGroup[] =>
  groups.map(group => (group.id === id ? { ...group, ...patch } : group));

/** Marks the conversations of the server's list that are also in the pinned list. */
export function mergePinnedConversations(groups: ChatGroup[], pinned: ChatGroup[]): ChatGroup[] {
  const pinOrderById = new Map(
    normalizeConversations(pinned).map((group, index) => [group.id, group.pinOrder ?? index + 1]),
  );
  return normalizeConversations(groups).map(group => ({
    ...group,
    isPinned: pinOrderById.has(group.id),
    pinOrder: pinOrderById.get(group.id) ?? null,
  }));
}

/** Moves a conversation's last line and unread badge along with a message that just arrived. */
export function applyMessageToConversations(
  groups: ChatGroup[],
  message: ChatMessage,
  { countsAsUnread, isActive }: { countsAsUnread: boolean; isActive: boolean },
): ChatGroup[] {
  return groups.map(group => {
    if (group.id !== message.groupId) return group;
    let unreadCount = group.unreadCount || 0;
    if (countsAsUnread) unreadCount += 1;
    else if (isActive) unreadCount = 0;
    // A reply kept in its thread is not the conversation's latest line: the preview stays as it was.
    if (message.threadOnly) return { ...group, unreadCount };
    return {
      ...group,
      lastMessage: message.message,
      lastMessageSentAt: message.sentAt,
      lastMessageUsername: message.username,
      unreadCount,
    };
  });
}

/** The direct or group conversation whose only members are these two people. */
export const findConversationOfTwo = (groups: ChatGroup[], first: string, second: string): ChatGroup | undefined =>
  groups.find(
    group =>
      group.users?.length === 2 &&
      group.users.some(member => member.username === first) &&
      group.users.some(member => member.username === second),
  );
