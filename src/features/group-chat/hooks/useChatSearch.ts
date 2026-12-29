import { foldCase } from '@/lib/format/localeFormatting';
import React from 'react';
import type { ChatMessage, ChatUserSummary } from '../types';
import { useChatServerSearch } from './useChatServerSearch';

type ChatSearchOptions = {
  productId: number | undefined;
  selectedGroupId: number | null;
  requestedGroupId: number | null;
  messages: ChatMessage[];
  people: ChatUserSummary[];
  /** Another side panel is open: the search results give way to it. */
  sidePanelOpen: boolean;
  scrollToMessage: (messageId: string) => void;
  showMessage: (groupId: number, messageId: string) => void;
};

/** Message search in the open conversation: the search bar, its results and stepping through them. */
export function useChatSearch({
  productId,
  selectedGroupId,
  requestedGroupId,
  messages,
  people,
  sidePanelOpen,
  scrollToMessage,
  showMessage,
}: ChatSearchOptions) {
  const [open, setOpen] = React.useState(false);
  const [hitId, setHitId] = React.useState<string | null>(null);
  /** The conversation a result opened: loading it (or reloading it at that message) keeps the search open. */
  const keepOpenForRef = React.useRef<number | null>(null);

  const userIdFor = React.useCallback(
    (name: string) => {
      const needle = foldCase(name);
      const person = people.find(candidate => foldCase(candidate.username) === needle);
      return person ? (person.userId ?? person.id) : null;
    },
    [people],
  );
  const server = useChatServerSearch({ open, groupId: selectedGroupId, productId: productId ?? null, userIdFor });
  const { reset, results, activeIndex, setActiveIndex } = server;

  const show = React.useCallback(() => setOpen(true), []);
  const close = React.useCallback(() => setOpen(false), []);
  React.useEffect(() => {
    if (open) return;
    setHitId(null);
    keepOpenForRef.current = null;
    reset();
  }, [open, reset]);
  React.useEffect(() => {
    if (sidePanelOpen) close();
  }, [close, sidePanelOpen]);
  // Moving to another conversation ends the search, unless a search result is what opened it.
  React.useEffect(() => {
    const keepOpenFor = keepOpenForRef.current;
    // The URL names the result's conversation before the page has switched to it.
    if (keepOpenFor !== null && (keepOpenFor === selectedGroupId || keepOpenFor === requestedGroupId)) return;
    keepOpenForRef.current = null;
    close();
  }, [close, selectedGroupId, requestedGroupId]);

  const openResult = (index: number) => {
    const result = results[index];
    if (!result) return;
    setActiveIndex(index);
    const loaded = selectedGroupId === result.groupId ? messages.find(message => message.id === result.id) : undefined;
    // A thread-only reply is not in the conversation: point at the message it answers.
    const target = loaded?.threadOnly && loaded.replyToMessageId ? String(loaded.replyToMessageId) : result.id;
    setHitId(target);
    if (loaded) {
      scrollToMessage(target);
      return;
    }
    // Not loaded yet (older, or another conversation): open the conversation at that message.
    keepOpenForRef.current = result.groupId;
    showMessage(result.groupId, result.id);
  };

  const step = (delta: 1 | -1) => {
    const count = results.length;
    if (!count) return;
    const beforeFirst = delta === 1 ? -1 : 0;
    const current = hitId === null ? beforeFirst : activeIndex;
    openResult((current + delta + count) % count);
  };

  return { open, hitId, server, show, close, openResult, step };
}

export type ChatSearch = ReturnType<typeof useChatSearch>;
