import React from 'react';
import type { ChatGroup, ChatMessage, ChatUserSummary } from '../types';
import { conversationIdentity, normalizeConversations } from './logic/conversationList';
import {
  findConversations,
  findPeopleWithoutChat,
  countUnread,
  sortConversations,
  sortPinnedConversations,
} from './logic/conversationSidebar';

export type ConversationFilter = 'all' | 'unread' | 'mentions';

const PAGE_SIZE = 40;

type ConversationSidebarOptions = {
  productId: number | undefined;
  groups: ChatGroup[];
  people: ChatUserSummary[];
  username: string;
  messagesByConversation: Record<string, ChatMessage[]>;
};

/** What the conversation list shows: its search, its filter, and the order of the conversations. */
export function useConversationSidebar({
  productId,
  groups,
  people,
  username,
  messagesByConversation,
}: ConversationSidebarOptions) {
  const [search, setSearch] = React.useState('');
  const [filter, setFilter] = React.useState<ConversationFilter>('all');
  const [limit, setLimit] = React.useState(PAGE_SIZE);
  const query = search.trim().toLowerCase();

  const clearSearch = React.useCallback(() => setSearch(''), []);
  React.useEffect(() => clearSearch(), [clearSearch, productId]);

  const conversations = React.useMemo(() => normalizeConversations(groups), [groups]);
  const unreadCounts = React.useMemo(
    () =>
      new Map(
        groups.map(group => [
          group.id,
          countUnread(group, messagesByConversation[conversationIdentity(group.id) ?? ''] ?? [], username),
        ]),
      ),
    [groups, messagesByConversation, username],
  );
  const unreadCountOf = React.useCallback((groupId: number) => unreadCounts.get(groupId) ?? 0, [unreadCounts]);

  const { pinned, others } = React.useMemo(() => {
    const pinnedFirst = sortPinnedConversations(conversations);
    const pinnedIds = new Set(pinnedFirst.map(group => group.id));
    return {
      pinned: pinnedFirst,
      others: sortConversations(conversations.filter(group => !pinnedIds.has(group.id))),
    };
  }, [conversations]);
  const matchesFilter = (group: ChatGroup) => {
    if (filter === 'unread') return unreadCountOf(group.id) > 0;
    if (filter === 'mentions') return Boolean(group.hasMention);
    return true;
  };
  const visiblePinned = pinned.filter(matchesFilter);

  return {
    search,
    setSearch,
    clearSearch,
    /** Set while the search results replace the list. */
    query,
    foundConversations: React.useMemo(
      () => findConversations(conversations, query, username, people),
      [conversations, people, query, username],
    ),
    foundPeople: React.useMemo(
      () => (query ? findPeopleWithoutChat(people, search, conversations, username) : []),
      [conversations, people, query, search, username],
    ),
    filter,
    changeFilter: (nextFilter: ConversationFilter) => {
      setFilter(nextFilter);
      setLimit(PAGE_SIZE);
    },
    unreadConversationCount: conversations.filter(group => unreadCountOf(group.id) > 0).length,
    mentionConversationCount: conversations.filter(group => group.hasMention).length,
    unreadCountOf,
    visiblePinned,
    visible: [...visiblePinned, ...others.filter(matchesFilter)],
    limit,
    showMore: () => setLimit(current => current + PAGE_SIZE),
  };
}

export type ConversationSidebarState = ReturnType<typeof useConversationSidebar>;
