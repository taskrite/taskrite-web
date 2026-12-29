import React from 'react';

/** This close to the end still counts as reading the latest messages. */
const NEAR_BOTTOM_PX = 120;
/** Rows can still grow in the frame after a scroll (images, previews), so every scroll runs a second time. */
export const SECOND_SCROLL_DELAY_MS = 40;
const HIGHLIGHT_MS = 2000;

/**
 * Scroll position of the message feed: whether the reader is at the end, how many messages arrived below,
 * scrolls that wait for the next render, and jumps to a single message.
 */
export function useFeedScroll(selectedGroupId: number | null) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const endRef = React.useRef<HTMLDivElement>(null);
  const isNearBottomRef = React.useRef(true);
  const isPrependingRef = React.useRef(false);
  const queuedScrollRef = React.useRef<{ pending: boolean; behavior: ScrollBehavior }>({
    pending: false,
    behavior: 'smooth',
  });
  const newBelowRef = React.useRef(0);
  const [newBelowCount, setNewBelowCount] = React.useState(0);
  const [scrollRequest, setScrollRequest] = React.useState(0);
  const rowsRef = React.useRef<Map<string, HTMLDivElement>>(new Map());
  const [highlightedMessageId, setHighlightedMessageId] = React.useState<string | null>(null);
  /** The message the URL asks for, until the feed has scrolled to it. */
  const linkedMessageIdRef = React.useRef<string | null>(null);

  const clearNewBelow = React.useCallback(() => {
    newBelowRef.current = 0;
    setNewBelowCount(0);
  }, []);
  const countNewBelow = React.useCallback(() => {
    newBelowRef.current += 1;
    setNewBelowCount(newBelowRef.current);
  }, []);

  /** Records whether the reader is at the end of the feed; measures it unless the caller knows. */
  const updateNearBottom = React.useCallback(
    (known?: boolean) => {
      const container = containerRef.current;
      const nearBottom =
        known ??
        (!container || container.scrollHeight - container.scrollTop - container.clientHeight <= NEAR_BOTTOM_PX);
      isNearBottomRef.current = nearBottom;
      if (nearBottom) clearNewBelow();
      return nearBottom;
    },
    [clearNewBelow],
  );

  const scrollToEnd = React.useCallback(
    (behavior: ScrollBehavior) => {
      const scroll = () => {
        endRef.current?.scrollIntoView({ block: 'end', behavior });
        updateNearBottom(true);
      };
      window.requestAnimationFrame(scroll);
      window.setTimeout(scroll, SECOND_SCROLL_DELAY_MS);
    },
    [updateNearBottom],
  );

  /** Queues a scroll to the end for the next `runQueuedScroll`. Without a behavior the last one stays. */
  const queueScrollToEnd = React.useCallback((behavior?: ScrollBehavior) => {
    queuedScrollRef.current = { pending: true, behavior: behavior ?? queuedScrollRef.current.behavior };
  }, []);
  const runQueuedScroll = React.useCallback(() => setScrollRequest(current => current + 1), []);
  const scrollToEndAfterRender = React.useCallback(
    (behavior?: ScrollBehavior) => {
      queueScrollToEnd(behavior);
      runQueuedScroll();
    },
    [queueScrollToEnd, runQueuedScroll],
  );

  /** A newly opened conversation starts at its end, or stays put when it was opened at a linked message. */
  const prepareOpening = React.useCallback((linkedMessageId: string | null) => {
    linkedMessageIdRef.current = linkedMessageId;
    isNearBottomRef.current = true;
  }, []);
  const finishOpening = React.useCallback(
    (linkedMessageId: string | null) => {
      queuedScrollRef.current = { pending: !linkedMessageId, behavior: 'auto' };
      runQueuedScroll();
    },
    [runQueuedScroll],
  );

  /** Call before older messages load; the returned function keeps the visible rows in place once they are added. */
  const holdPosition = React.useCallback(() => {
    const container = containerRef.current;
    const previousHeight = container?.scrollHeight ?? 0;
    return () => {
      isPrependingRef.current = true;
      requestAnimationFrame(() => {
        if (container) container.scrollTop = container.scrollHeight - previousHeight + container.scrollTop;
        isPrependingRef.current = false;
        updateNearBottom(false);
      });
    };
  }, [updateNearBottom]);

  const registerRow = React.useCallback((messageId: string, element: HTMLDivElement | null) => {
    if (element) rowsRef.current.set(messageId, element);
    else rowsRef.current.delete(messageId);
  }, []);
  const scrollToMessage = React.useCallback((messageId: string) => {
    const row = rowsRef.current.get(messageId);
    if (!row) return;
    row.tabIndex = -1;
    row.focus({ preventScroll: true });
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlightedMessageId(messageId);
    setTimeout(() => setHighlightedMessageId(null), HIGHLIGHT_MS);
  }, []);

  // Keep the end in view when the feed's box changes size (composer grows, panels open).
  React.useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (isNearBottomRef.current) scrollToEnd('auto');
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [scrollToEnd, selectedGroupId]);

  return {
    containerRef,
    endRef,
    isNearBottomRef,
    isPrependingRef,
    queuedScrollRef,
    linkedMessageIdRef,
    newBelowCount,
    scrollRequest,
    highlightedMessageId,
    clearNewBelow,
    countNewBelow,
    updateNearBottom,
    scrollToEnd,
    queueScrollToEnd,
    runQueuedScroll,
    scrollToEndAfterRender,
    prepareOpening,
    finishOpening,
    holdPosition,
    registerRow,
    scrollToMessage,
  };
}

export type FeedScroll = ReturnType<typeof useFeedScroll>;
