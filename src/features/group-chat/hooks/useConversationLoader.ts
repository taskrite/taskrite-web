import { useCallback, useEffect, useState } from 'react';
import { fetchConversations } from './logic/chatRequests';
import type { ConversationStore } from './useConversationStore';

type ConversationLoaderOptions = {
  productId: number | undefined;
  pinsStorageKey: string | null;
  joinedGroupIds: number[];
  /** Changes when the server says the list changed. */
  listVersion: number;
  requestedGroupId: number | null;
  store: ConversationStore;
};

/** Loads the workspace's conversations and keeps the selected one in step with the URL. */
export function useConversationLoader({
  productId,
  pinsStorageKey,
  joinedGroupIds,
  listVersion,
  requestedGroupId,
  store: { groups, setGroups, selectedGroup, setSelectedGroup },
}: ConversationLoaderOptions) {
  const [failure, setFailure] = useState<{ status?: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const selectedGroupId = selectedGroup?.id ?? null;

  useEffect(() => {
    setGroups([]);
    setSelectedGroup(null);
  }, [productId, setGroups, setSelectedGroup]);

  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    setLoading(true);
    setFailure(null);
    fetchConversations(productId, pinsStorageKey)
      .then(conversations => {
        if (cancelled) return;
        setGroups(conversations);
        setSelectedGroup(current => current && (conversations.find(group => group.id === current.id) ?? null));
      })
      .catch(error => {
        if (cancelled) return;
        const status = error?.status;
        if (status === 403) {
          setGroups([]);
          setSelectedGroup(null);
        }
        setFailure({ status });
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [productId, pinsStorageKey, joinedGroupIds, listVersion, attempt, setGroups, setSelectedGroup]);

  useEffect(() => {
    if (!requestedGroupId) {
      if (selectedGroupId) setSelectedGroup(null);
      return;
    }
    if (groups.length === 0) return;
    const requested = groups.find(group => group.id === requestedGroupId);
    if (!requested || selectedGroupId === requested.id) return;
    setSelectedGroup(requested);
  }, [groups, requestedGroupId, selectedGroupId, setSelectedGroup]);

  const retry = useCallback(() => setAttempt(current => current + 1), []);
  return { failure, loading, retry };
}

/**
 * Asks the shared activity layer to rejoin only when this page sees a conversation set it has not
 * joined yet (a new or removed group). On open both already hold the same list: no second read.
 */
export function useRejoinChangedConversations(
  groups: ConversationStore['groups'],
  joinedGroupIds: number[],
  refreshChatActivity: () => void,
) {
  const conversationKey = groups
    .map(group => group.id)
    .sort((left, right) => left - right)
    .join(',');
  const joinedKey = joinedGroupIds.join(',');
  useEffect(() => {
    if (!conversationKey || conversationKey === joinedKey) return;
    refreshChatActivity();
  }, [conversationKey, joinedKey, refreshChatActivity]);
}
