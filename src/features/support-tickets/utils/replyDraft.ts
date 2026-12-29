import { resolveApiError } from '@/lib/api/apiErrors';
import { attachmentRequestId } from './createTicketWithAttachments';

/** 'unknown' means the server may have stored the reply although no acknowledgement arrived. */
export type ReplyResult = { kind: 'sent' | 'unknown' } | { kind: 'error'; message: string };

/** One attempt to send a given text. Retrying the same text reuses the key, so the server stores it once. */
export type ReplyIntent = { revision: number; content: string; key?: string };

export type ReplyDraft = {
  text: string;
  /** Grows with every edit, so an acknowledgement clears only the text that was actually sent. */
  revision: number;
  sending: boolean;
  intent?: ReplyIntent;
  result?: ReplyResult;
};

export const EMPTY_REPLY: ReplyDraft = { text: '', revision: 0, sending: false };

const STORAGE_PREFIX = 'taskrite:support-reply-draft:';
const MAX_STORED_LENGTH = 20_000;

export function readStoredReply(key: string): string {
  try {
    return sessionStorage.getItem(STORAGE_PREFIX + key) || '';
  } catch {
    return '';
  }
}

export function storeReply(key: string, text: string): void {
  try {
    if (text) sessionStorage.setItem(STORAGE_PREFIX + key, text.slice(0, MAX_STORED_LENGTH));
    else sessionStorage.removeItem(STORAGE_PREFIX + key);
  } catch {
    /* draft is a convenience */
  }
}

/** Reuses the previous attempt while neither the draft nor its content changed; otherwise starts a new one. */
export function replyIntentFor(draft: ReplyDraft, content: string, receiptsEnabled: boolean): ReplyIntent {
  const previous = draft.intent;
  if (previous?.revision === draft.revision && previous.content === content) return previous;
  return { revision: draft.revision, content, key: receiptsEnabled ? attachmentRequestId() : undefined };
}

/** Lost connections, timeouts and server errors leave the outcome open; anything else is a definite rejection. */
export function replyResultFromError(error: unknown, locale: string): ReplyResult {
  const { status, message } = resolveApiError(error, { locale, operation: 'support.manage' });
  const outcomeUnknown = status === 0 || status === 408 || status >= 500;
  return outcomeUnknown ? { kind: 'unknown' } : { kind: 'error', message };
}

/** The draft after its reply finished. Text typed while the reply was being sent is kept. */
export function settleReply(draft: ReplyDraft, submittedRevision: number, result: ReplyResult): ReplyDraft {
  const clear = result.kind === 'sent' && draft.revision === submittedRevision;
  return { ...draft, ...(clear ? { text: '', intent: undefined } : {}), sending: false, result };
}
