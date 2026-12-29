import API_URLS from '@/config/apiConfig';
import { authFetch, authPost } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import type { ChatGroup, ChatMessage, ChatMessagesPageResponse, ChatUserSummary } from '../../types';
import { toChatMessage, toChatUser } from './chatPayloads';
import { mergePinnedConversations } from './conversationList';
import { readLocalPins } from './conversationPins';

const DEFAULT_PAGE_SIZE = 50;

export async function fetchConversations(productId: number, pinsStorageKey: string | null): Promise<ChatGroup[]> {
  const [groupsResponse, pinnedResponse] = await Promise.all([
    authFetch(API_URLS.chatGroups(productId)),
    authFetch(API_URLS.chatPinnedConversations(productId)),
  ]);
  if (!groupsResponse.ok)
    throw Object.assign(new Error('Conversations unavailable'), { status: groupsResponse.status });
  const groups = await groupsResponse.json();
  const pinned = pinnedResponse.ok ? await pinnedResponse.json() : readLocalPins(pinsStorageKey);
  return mergePinnedConversations(Array.isArray(groups) ? groups : [], Array.isArray(pinned) ? pinned : []);
}

export type ChatMessagesPage = {
  items: ChatMessage[];
  hasMore: boolean;
  oldestMessageId: number | null;
  newestMessageId: number | null;
};

/** The latest messages of a conversation, or the ones just before `beforeMessageId`. */
export async function fetchMessagesPage(
  groupId: number,
  beforeMessageId?: number | null,
  pageSize = DEFAULT_PAGE_SIZE,
  signal?: AbortSignal,
): Promise<ChatMessagesPage> {
  const url = API_URLS.chatMessages(groupId, beforeMessageId, pageSize);
  const response = signal ? await authFetch(url, { signal }) : await authFetch(url);
  await ensureApiSuccess(response, 'message.send');
  const page: ChatMessagesPageResponse = await response.json();
  return {
    items: Array.isArray(page?.items) ? page.items.map(toChatMessage) : [],
    hasMore: Boolean(page?.hasMore),
    oldestMessageId: page?.oldestMessageId ?? null,
    newestMessageId: page?.newestMessageId ?? null,
  };
}

/** The members in the response body; anything that is not a list counts as no members. */
export async function readMembers(response: Response): Promise<ChatUserSummary[]> {
  const members = await response.json();
  return Array.isArray(members) ? members.map(toChatUser) : [];
}

export async function postConversationRead(groupId: number): Promise<void> {
  const response = await authPost(API_URLS.chatMarkConversationRead(groupId), {});
  await ensureApiSuccess(response, 'message.send');
}
