import React from 'react';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { EMPTY_REPLY, readStoredReply, storeReply, type ReplyDraft } from '../utils/replyDraft';

export type ReplyDraftHandle = {
  draft: ReplyDraft;
  updateDraft: (update: (draft: ReplyDraft) => ReplyDraft) => void;
  /** Tickets whose reply is still being sent; shared by all tickets opened in this workspace. */
  pendingReplies: Set<number>;
  scope: ReturnType<typeof useAsyncScope>;
};

/**
 * Reply drafts of every ticket opened in this workspace, so moving between tickets keeps them apart.
 *
 * A draft also survives a reload of this tab (sessionStorage). It is restored only until the user edits
 * the ticket's draft in this session, and removed once the reply is sent or emptied.
 */
export function useReplyDraft(workspaceKey: string, ticketId: number): ReplyDraftHandle {
  const scope = useAsyncScope(workspaceKey);
  const [drafts, setDrafts] = React.useState(() => new Map<number, ReplyDraft>());
  const touched = React.useRef(new Set<number>());
  const pendingReplies = React.useRef(new Set<number>());

  const storageKey = `${workspaceKey}:${ticketId}`;
  const storedText = React.useMemo(() => (ticketId ? readStoredReply(storageKey) : ''), [storageKey, ticketId]);
  const current = drafts.get(ticketId);
  if (current) touched.current.add(ticketId);

  const untouchedDraft = React.useCallback(
    () => (touched.current.has(ticketId) || !storedText ? EMPTY_REPLY : { ...EMPTY_REPLY, text: storedText }),
    [ticketId, storedText],
  );

  React.useEffect(() => {
    if (!ticketId) return;
    if (current) {
      if (!current.sending) storeReply(storageKey, current.text);
    } else if (touched.current.has(ticketId)) storeReply(storageKey, '');
  }, [storageKey, ticketId, current]);

  const updateDraft = React.useCallback(
    (update: (draft: ReplyDraft) => ReplyDraft) => {
      setDrafts(previous => {
        const next = new Map(previous);
        const draft = update(previous.get(ticketId) ?? untouchedDraft());
        touched.current.add(ticketId);
        if (!draft.text && !draft.sending && !draft.result) next.delete(ticketId);
        else next.set(ticketId, draft);
        return next;
      });
    },
    [ticketId, untouchedDraft],
  );

  return { draft: current ?? untouchedDraft(), updateDraft, pendingReplies: pendingReplies.current, scope };
}
