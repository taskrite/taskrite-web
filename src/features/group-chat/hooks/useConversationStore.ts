import React from 'react';
import type { ChatGroup } from '../types';
import { patchConversationIn } from './logic/conversationList';

/** The conversation list and the selected conversation, which is kept as its own copy of the list's record. */
export function useConversationStore(showConversation: (groupId: number, options?: { replace?: boolean }) => void) {
  const [groups, setGroups] = React.useState<ChatGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = React.useState<ChatGroup | null>(null);
  /** The selected conversation for code that outlives a render (requests, timers, hub events). */
  const activeConversationIdRef = React.useRef<number | null>(null);

  const patchConversation = React.useCallback((id: number, patch: Partial<ChatGroup>) => {
    setGroups(current => patchConversationIn(current, id, patch));
    setSelectedGroup(current => (current?.id === id ? { ...current, ...patch } : current));
  }, []);

  const markReadLocally = React.useCallback((id: number) => {
    setGroups(current => patchConversationIn(current, id, { unreadCount: 0 }));
  }, []);

  const selectConversation = React.useCallback(
    (group: ChatGroup, options?: { replace?: boolean }) => {
      setSelectedGroup(current => (current?.id === group.id ? current : group));
      showConversation(group.id, options);
    },
    [showConversation],
  );

  return {
    groups,
    setGroups,
    selectedGroup,
    setSelectedGroup,
    activeConversationIdRef,
    patchConversation,
    markReadLocally,
    selectConversation,
  };
}

export type ConversationStore = ReturnType<typeof useConversationStore>;
