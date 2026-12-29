import React from 'react';
import type { ChatMessage } from '../types';
import { collectThreadReplies, groupRepliesByParent } from './logic/messageThreads';

const NO_REPLIES: ChatMessage[] = [];

/** The reply thread open in the side panel. It gives way to the details panel and to another conversation. */
export function useMessageThread(messages: ChatMessage[], selectedGroupId: number | null, detailsOpen: boolean) {
  const [rootId, setRootId] = React.useState<string | null>(null);
  const close = React.useCallback(() => setRootId(null), []);

  React.useEffect(() => close(), [close, selectedGroupId]);
  React.useEffect(() => {
    if (detailsOpen) close();
  }, [close, detailsOpen]);

  const repliesByParent = React.useMemo(() => groupRepliesByParent(messages), [messages]);
  const replies = React.useMemo(
    () => (rootId ? collectThreadReplies(rootId, repliesByParent) : NO_REPLIES),
    [repliesByParent, rootId],
  );
  const root = rootId ? (messages.find(message => message.id === rootId) ?? null) : null;
  const repliesTo = (messageId: string) => repliesByParent.get(messageId) ?? NO_REPLIES;

  return { rootId, root, replies, repliesTo, open: setRootId as (messageId: string) => void, close };
}

export type MessageThread = ReturnType<typeof useMessageThread>;
