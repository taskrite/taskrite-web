import { useEffect } from 'react';
import type { ChatMessage } from '../types';
import type { ConversationStore } from './useConversationStore';
import { SECOND_SCROLL_DELAY_MS, type FeedScroll } from './useFeedScroll';
import type { ReadReceipts } from './useReadReceipts';

type FeedScrollEffectsOptions = {
  activeConversationIdRef: ConversationStore['activeConversationIdRef'];
  feed: FeedScroll;
  markRead: ReadReceipts['markRead'];
  messages: ChatMessage[];
  requestedGroupId: number | null;
  selectedGroupId: number | null;
};

/**
 * Scrolls once the rendered messages are in the page: first the queued scroll to the end, then the jump to
 * the message the URL names. Runs after the hooks that load and receive messages, because they queue the scroll.
 */
export function useFeedScrollEffects({
  activeConversationIdRef,
  feed: { endRef, queuedScrollRef, scrollRequest, updateNearBottom, linkedMessageIdRef, scrollToMessage },
  markRead,
  messages,
  requestedGroupId,
  selectedGroupId,
}: FeedScrollEffectsOptions) {
  useEffect(() => {
    const { pending, behavior } = queuedScrollRef.current;
    if (!pending) return;
    const scrollToEnd = () => {
      endRef.current?.scrollIntoView({ behavior, block: 'end' });
      queuedScrollRef.current = { pending: false, behavior: 'smooth' };
      updateNearBottom(true);
      if (activeConversationIdRef.current) markRead(activeConversationIdRef.current);
    };
    scrollToEnd();
    const frame = window.requestAnimationFrame(scrollToEnd);
    const timeout = window.setTimeout(scrollToEnd, SECOND_SCROLL_DELAY_MS);
    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timeout);
    };
  }, [activeConversationIdRef, endRef, markRead, queuedScrollRef, scrollRequest, updateNearBottom]);

  useEffect(() => {
    if (!requestedGroupId || selectedGroupId !== requestedGroupId) return;
    const linkedMessageId = linkedMessageIdRef.current;
    if (!linkedMessageId || !messages.some(message => message.id === linkedMessageId)) return;
    scrollToMessage(linkedMessageId);
    linkedMessageIdRef.current = null;
  }, [linkedMessageIdRef, messages, requestedGroupId, scrollToMessage, selectedGroupId]);
}
