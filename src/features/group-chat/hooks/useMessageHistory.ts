import React from 'react';
import { logApiFailure } from '@/lib/api/apiErrors';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { mergeMessagesAscending } from '../utils/messages/messageMerging';
import type { ChatMessage } from '../types';
import { fetchMessagesPage } from './logic/chatRequests';
import { conversationIdentity } from './logic/conversationList';
import type { useCanonicalReactions } from './useCanonicalReactions';
import type { ConversationStore } from './useConversationStore';
import type { FeedScroll } from './useFeedScroll';
import type { MessageIdentity } from './useMessageIdentity';
import type { MessageStore } from './useMessageStore';
import type { ReadReceipts } from './useReadReceipts';

/** Scrolling this close to the top loads the previous page. */
const LOAD_OLDER_PX = 120;

type MessageHistoryOptions = {
  conversations: ConversationStore;
  store: MessageStore;
  /** Reactions are read apart from the messages and must know which messages were just loaded. */
  reactions: Pick<ReturnType<typeof useCanonicalReactions>, 'checkpoint' | 'snapshotLoaded'>;
  feed: FeedScroll;
  receipts: ReadReceipts;
  mergeServerMessages: MessageIdentity['mergeServerMessages'];
  requestedMessageId: string | null;
  /** The conversation is read again whenever one of these changes. */
  reloadOn: { username: string; connection: unknown; isConnected: boolean };
  /** Resets what belongs to the previous conversation, before the new one loads. Must keep its identity. */
  onOpen: () => void;
  /** Loads what is shown beside the messages, right after the messages were requested. Must keep its identity. */
  loadSharedContent: (groupId: number) => void;
};

/** Reads the open conversation page by page: on opening, on reconnecting, and while scrolling up. */
export function useMessageHistory({
  conversations: { selectedGroup, activeConversationIdRef, markReadLocally },
  store: { messages, selectedIdentity, setFailure, updateMessages, clearMessages },
  reactions: { checkpoint, snapshotLoaded },
  feed,
  receipts: { isReaderPresent, markRead },
  mergeServerMessages,
  requestedMessageId,
  reloadOn: { username, connection, isConnected },
  onOpen,
  loadSharedContent,
}: MessageHistoryOptions) {
  const [loading, setLoading] = React.useState(false);
  const [loadingOlder, setLoadingOlder] = React.useState(false);
  const [hasOlder, setHasOlder] = React.useState(false);
  const [attempt, setAttempt] = React.useState(0);
  const selectedGroupId = selectedGroup?.id ?? null;
  const createdBy = selectedGroup?.createdBy ?? null;
  const { clearNewBelow, prepareOpening, finishOpening, scrollToEndAfterRender, holdPosition } = feed;

  /** Reads the latest page again, for example after something was posted for the user. */
  const refresh = React.useCallback(
    async (groupId: number, settledClientMessageId?: string): Promise<ChatMessage[]> => {
      const session = getSessionScopeVersion();
      try {
        const reactionRead = checkpoint();
        const page = await fetchMessagesPage(groupId);
        if (session !== getSessionScopeVersion()) return [];
        updateMessages(conversationIdentity(groupId), current =>
          mergeServerMessages(current, page.items, settledClientMessageId),
        );
        if (activeConversationIdRef.current !== groupId) return page.items;
        snapshotLoaded(reactionRead, page.items);
        setHasOlder(current => current || page.hasMore);
        scrollToEndAfterRender('smooth');
        return page.items;
      } catch (error) {
        logApiFailure('Error refreshing messages:', error);
        return [];
      }
    },
    [activeConversationIdRef, checkpoint, mergeServerMessages, scrollToEndAfterRender, snapshotLoaded, updateMessages],
  );

  React.useEffect(() => {
    activeConversationIdRef.current = selectedGroupId;
    clearNewBelow();
    if (!selectedGroupId) return;
    let cancelled = false;
    const session = getSessionScopeVersion();
    const ownsRead = () => !cancelled && session === getSessionScopeVersion();
    const identity = conversationIdentity(selectedGroupId);
    prepareOpening(requestedMessageId);
    setFailure(null);
    setLoading(true);
    setLoadingOlder(false);
    setHasOlder(false);
    onOpen();
    markReadLocally(selectedGroupId);

    const reactionRead = checkpoint();
    fetchMessagesPage(selectedGroupId, requestedMessageId ? Number(requestedMessageId) + 1 : undefined)
      .then(page => {
        if (!ownsRead()) return;
        if (requestedMessageId && !page.items.some(message => message.id === requestedMessageId))
          throw Object.assign(new Error('Message unavailable'), { status: 404 });
        updateMessages(identity, current => mergeServerMessages(current, page.items, undefined, { replacePage: true }));
        snapshotLoaded(reactionRead, page.items);
        setHasOlder(page.hasMore);
        finishOpening(requestedMessageId);
        markRead(selectedGroupId);
      })
      .catch(error => {
        if (!ownsRead()) return;
        setFailure({ status: error?.status });
        if (error?.status === 403) clearMessages(identity);
        setHasOlder(false);
      })
      .finally(() => {
        if (ownsRead()) setLoading(false);
      });
    loadSharedContent(selectedGroupId);
    return () => {
      cancelled = true;
    };
  }, [
    activeConversationIdRef,
    attempt,
    checkpoint,
    clearMessages,
    clearNewBelow,
    connection,
    createdBy,
    finishOpening,
    isConnected,
    loadSharedContent,
    markRead,
    markReadLocally,
    mergeServerMessages,
    onOpen,
    prepareOpening,
    requestedMessageId,
    selectedGroupId,
    setFailure,
    snapshotLoaded,
    updateMessages,
    username,
  ]);

  const loadOlder = async () => {
    const oldestId = Number(messages[0]?.id);
    if (!selectedGroup || loadingOlder || !hasOlder || !Number.isFinite(oldestId) || oldestId <= 0) return;
    const keepPosition = holdPosition();
    setLoadingOlder(true);
    try {
      const reactionRead = checkpoint();
      const page = await fetchMessagesPage(selectedGroup.id, oldestId);
      keepPosition();
      updateMessages(selectedIdentity, current => mergeMessagesAscending(page.items, current));
      snapshotLoaded(reactionRead, page.items);
      setHasOlder(page.hasMore);
    } catch (error) {
      logApiFailure('Error loading older messages:', error);
    } finally {
      setLoadingOlder(false);
    }
  };

  const handleScroll = () => {
    const container = feed.containerRef.current;
    if (!container || feed.isPrependingRef.current) return;
    const nearBottom = feed.updateNearBottom();
    const activeId = activeConversationIdRef.current;
    if (nearBottom && activeId && isReaderPresent()) markRead(activeId);
    if (container.scrollTop <= LOAD_OLDER_PX && hasOlder && !loadingOlder && !loading) void loadOlder();
  };

  const retry = () => setAttempt(current => current + 1);

  return { loading, loadingOlder, hasOlder, retry, refresh, loadOlder, handleScroll };
}

export type MessageHistory = ReturnType<typeof useMessageHistory>;
