import React from 'react';
import { useNotification } from '@/context/NotificationContext';
import { useI18n } from '@/context/LanguageContext';
import { useAsyncScope } from '@/hooks/useAsyncScope';
import { addSupportTicketResponse } from '../api/supportTicketApi';
import type { SupportTicket } from '../types';
import { replyIntentFor, replyResultFromError, settleReply, type ReplyResult } from '../utils/replyDraft';
import type { ReplyDraftHandle } from './useReplyDraft';

const REPLY_TIMEOUT_MS = 30_000;

/** Rejects with a TimeoutError when the server does not acknowledge in time; the request is then aborted. */
async function sendReplyWithDeadline(productId: number, ticketId: number, content: string, key?: string) {
  const controller = new AbortController();
  let timer: number | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => {
      reject(new DOMException('', 'TimeoutError'));
      controller.abort();
    }, REPLY_TIMEOUT_MS);
  });
  try {
    await Promise.race([addSupportTicketResponse(productId, ticketId, content, controller.signal, key), deadline]);
  } finally {
    window.clearTimeout(timer);
  }
}

type Options = {
  reply: ReplyDraftHandle;
  productId: number | null;
  /** The ticket in the URL; replies and notifications are bound to it, not to a ticket still on screen. */
  routeTicketId: number | null;
  ticket: SupportTicket | null;
  detailState: string;
  authorizationStatus: string;
  canSend: boolean;
  /** Reloads the conversation after a stored reply; must stop when `isCurrent` turns false. */
  onSent: (ticketId: number, isCurrent: () => boolean) => void;
};

/** Sends the reply draft of the open ticket and reports the outcome once that ticket is on screen again. */
export function useSupportReply({
  reply,
  productId,
  routeTicketId,
  ticket,
  detailState,
  authorizationStatus,
  canSend,
  onSent,
}: Options) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const { draft, updateDraft, pendingReplies, scope } = reply;
  const view = useAsyncScope(JSON.stringify([scope.key, routeTicketId, authorizationStatus, detailState, ticket?.id]));
  const reportedResult = React.useRef(draft.result);

  const setText: React.Dispatch<React.SetStateAction<string>> = value =>
    updateDraft(previous => ({
      ...previous,
      text: typeof value === 'function' ? value(previous.text) : value,
      revision: previous.revision + 1,
    }));

  const send = async () => {
    const content = draft.text.trim();
    const ticketId = ticket?.id;
    if (!content || !ticketId || ticketId !== routeTicketId || pendingReplies.has(ticketId)) return;
    if (!productId || !canSend || authorizationStatus !== 'authorized' || detailState !== 'ready') return;

    const ownsScope = scope.capture();
    const submittedRevision = draft.revision;
    const intent = replyIntentFor(draft, content, Boolean(ticket.replyReceiptsEnabled));
    pendingReplies.add(ticketId);
    updateDraft(previous => ({ ...previous, intent, sending: true, result: undefined }));
    let result: ReplyResult;
    try {
      await sendReplyWithDeadline(productId, ticketId, content, intent.key);
      result = { kind: 'sent' };
    } catch (error) {
      result = replyResultFromError(error, locale);
    } finally {
      pendingReplies.delete(ticketId);
    }
    if (!ownsScope()) return;
    updateDraft(previous => settleReply(previous, submittedRevision, result));
  };

  React.useEffect(() => {
    const result = draft.result;
    if (!result || result === reportedResult.current) return;
    if (
      !routeTicketId ||
      ticket?.id !== routeTicketId ||
      detailState !== 'ready' ||
      authorizationStatus !== 'authorized'
    )
      return;
    reportedResult.current = result;
    if (result.kind === 'error') {
      addNotification(result.message, 'error');
    } else if (result.kind === 'sent') {
      const isCurrent = view.capture();
      addNotification(t('supportTickets.success.responseAdded'), 'success');
      onSent(routeTicketId, isCurrent);
    }
  }, [draft.result, routeTicketId, ticket?.id, detailState, authorizationStatus, addNotification, t, view, onSent]);

  return { setText, send };
}
