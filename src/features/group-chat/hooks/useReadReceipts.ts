import { useCallback, useEffect, useRef } from 'react';
import { logApiFailure } from '@/lib/api/apiErrors';
import { postConversationRead } from './logic/chatRequests';
import type { ConversationStore } from './useConversationStore';
import type { FeedScroll } from './useFeedScroll';

/** Reading a burst of messages sends one receipt. */
const READ_DEBOUNCE_MS = 400;

type ReadReceiptsOptions = {
  store: Pick<ConversationStore, 'activeConversationIdRef' | 'markReadLocally'>;
  feed: Pick<FeedScroll, 'isNearBottomRef' | 'updateNearBottom' | 'clearNewBelow'>;
  refreshChatActivity: () => void;
};

/**
 * Marks conversations as read. The open conversation only counts as read while its reader can see the
 * latest messages: the window is visible and focused, and the feed is at its end.
 */
export function useReadReceipts({
  store: { activeConversationIdRef, markReadLocally },
  feed: { isNearBottomRef, updateNearBottom, clearNewBelow },
  refreshChatActivity,
}: ReadReceiptsOptions) {
  const isVisibleRef = useRef(typeof document === 'undefined' ? true : document.visibilityState === 'visible');
  const isFocusedRef = useRef(typeof document === 'undefined' ? true : document.hasFocus());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isReaderPresent = useCallback(() => isVisibleRef.current && isFocusedRef.current, []);

  /** Needs no open conversation: also the "mark as read" action of the conversation list. */
  const markReadNow = useCallback(
    (groupId: number) => {
      markReadLocally(groupId);
      postConversationRead(groupId)
        .then(refreshChatActivity)
        .catch(error => logApiFailure('Error marking conversation as read:', error));
    },
    [markReadLocally, refreshChatActivity],
  );

  const cancelPending = useCallback(() => {
    if (!timerRef.current) return;
    clearTimeout(timerRef.current);
    timerRef.current = null;
  }, []);

  /** Marks the open conversation as read if its reader still sees the latest messages when the receipt is due. */
  const markRead = useCallback(
    (groupId: number, options?: { immediate?: boolean }) => {
      if (!groupId) return;
      const markIfSeen = () => {
        if (activeConversationIdRef.current !== groupId || !isReaderPresent() || !isNearBottomRef.current) return;
        clearNewBelow();
        markReadNow(groupId);
      };
      cancelPending();
      if (options?.immediate) markIfSeen();
      else timerRef.current = setTimeout(markIfSeen, READ_DEBOUNCE_MS);
    },
    [activeConversationIdRef, cancelPending, clearNewBelow, isNearBottomRef, isReaderPresent, markReadNow],
  );

  useEffect(() => {
    const markActiveIfSeen = () => {
      updateNearBottom();
      const activeId = activeConversationIdRef.current;
      if (activeId && isNearBottomRef.current && isReaderPresent()) markRead(activeId);
    };
    const handleVisibility = () => {
      isVisibleRef.current = document.visibilityState === 'visible';
      if (isVisibleRef.current) markActiveIfSeen();
    };
    const handleFocus = () => {
      isFocusedRef.current = true;
      markActiveIfSeen();
    };
    const handleBlur = () => {
      isFocusedRef.current = false;
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('blur', handleBlur);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('blur', handleBlur);
    };
  }, [activeConversationIdRef, isNearBottomRef, isReaderPresent, markRead, updateNearBottom]);

  useEffect(() => cancelPending, [cancelPending]);

  return { isReaderPresent, markRead, markReadNow };
}

export type ReadReceipts = ReturnType<typeof useReadReceipts>;
