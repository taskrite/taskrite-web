import React from 'react';
import API_URLS from '@/config/apiConfig';
import type { User } from '@/context/AuthContext';
import { authPost } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { createClientMessageId } from '../utils/chatUserUtils';
import { isCanonicalChatMessageId } from '../utils/messages/messageMerging';
import type { ChatMessage } from '../types';
import { toChatMessage } from './logic/chatPayloads';
import { confirmSentMessage, createOptimisticMessage, findServerCopy, markSendFailed } from './logic/outgoingMessage';
import type { ComposerDraft } from './useComposerDraft';
import type { ConversationStore } from './useConversationStore';
import type { FeedScroll } from './useFeedScroll';
import type { MessageIdentity } from './useMessageIdentity';
import type { MessageStore } from './useMessageStore';
import type { TypingSignal } from './useTypingSignal';

type MessageSendingOptions = {
  sender: { user: User | null; username: string };
  conversations: Pick<ConversationStore, 'selectedGroup' | 'activeConversationIdRef'>;
  store: MessageStore;
  dedupeMessages: MessageIdentity['dedupeMessages'];
  draft: ComposerDraft;
  stopTyping: TypingSignal['stopTyping'];
  scrollToEndAfterRender: FeedScroll['scrollToEndAfterRender'];
  refreshMessages: (groupId: number, settledClientMessageId?: string) => Promise<ChatMessage[]>;
};

type OutgoingMessage = {
  text: string;
  reply: ChatMessage | null;
  /** Keeps a thread reply out of the conversation. */
  threadOnly?: boolean;
  /** Runs once the message is in the feed, before the request. */
  onShown?: (groupId: number) => void;
};

const sendRequestOf = (message: ChatMessage) => ({
  groupId: message.groupId,
  message: message.message,
  replyToMessageId: message.replyToMessageId ?? null,
  threadOnly: message.threadOnly === true,
  clientMessageId: message.clientMessageId,
});

/** Sends messages optimistically: they show at once, and are confirmed, or marked as failed, when the server answers. */
export function useMessageSending({
  sender,
  conversations: { selectedGroup, activeConversationIdRef },
  store: { selectedIdentity, updateMessages },
  dedupeMessages,
  draft,
  stopTyping,
  scrollToEndAfterRender,
  refreshMessages,
}: MessageSendingOptions) {
  const [sending, setSending] = React.useState(false);
  /** Blocks a second send in the same tick, before `sending` has rendered. */
  const sendingRef = React.useRef(false);

  const whileSending = async <Result>(work: () => Promise<Result>): Promise<Result> => {
    sendingRef.current = true;
    setSending(true);
    try {
      return await work();
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  /** Sends a message that is already in the feed. Resolves true when the server took it. */
  const publish = async (identity: string, pending: ChatMessage): Promise<boolean> => {
    const { clientMessageId, groupId } = pending;
    if (!clientMessageId) return false;
    const session = getSessionScopeVersion();
    try {
      const response = await authPost(API_URLS.chatSendMessage, sendRequestOf(pending));
      await ensureApiSuccess(response, 'message.send');
      const raw = await response.json().catch(() => null);
      if (session !== getSessionScopeVersion()) return false;
      const saved = raw ? toChatMessage(raw) : null;
      if (saved?.clientMessageId && saved.clientMessageId !== clientMessageId)
        throw new Error('Unexpected chat send identity');
      if (saved && isCanonicalChatMessageId(saved.id) && saved.groupId === groupId)
        updateMessages(identity, current => dedupeMessages(confirmSentMessage(current, pending, saved)));
      else await refreshMessages(groupId, clientMessageId);
      return true;
    } catch {
      if (session === getSessionScopeVersion())
        updateMessages(identity, current => markSendFailed(current, clientMessageId));
      return false;
    }
  };

  /** Resolves true when the message was handled while its conversation stayed open. */
  const post = async ({ text, reply, threadOnly, onShown }: OutgoingMessage): Promise<boolean> => {
    if (!text.trim() || !selectedGroup || !selectedIdentity || sendingRef.current) return false;
    const groupId = selectedGroup.id;
    const clientMessageId = createClientMessageId();
    const session = getSessionScopeVersion();
    return whileSending(async () => {
      const answered =
        reply && !isCanonicalChatMessageId(reply.id) ? findServerCopy(reply, await refreshMessages(groupId)) : reply;
      if (activeConversationIdRef.current !== groupId || session !== getSessionScopeVersion()) return false;
      const pending = createOptimisticMessage({
        idPrefix: 'temp',
        clientMessageId,
        groupId,
        sender,
        text,
        reply: {
          replyToMessageId: answered ? Number(answered.id) : undefined,
          replyToMessage: reply?.message,
          replyToUsername: reply?.username,
          replyToName: reply?.name,
          replyToSurname: reply?.surname,
          threadOnly: threadOnly || undefined,
        },
      });
      updateMessages(selectedIdentity, current => dedupeMessages([...current, pending]));
      onShown?.(groupId);
      await publish(selectedIdentity, pending);
      return activeConversationIdRef.current === groupId;
    });
  };

  const sendDraft = () =>
    post({
      text: draft.text,
      reply: draft.replyingTo,
      onShown: groupId => {
        scrollToEndAfterRender('smooth');
        draft.clearText();
        stopTyping(groupId);
        draft.setReplyingTo(null);
      },
    });

  const sendCode = async () => {
    const { language, title, content, setOpen, clear } = draft.code;
    if (!content.trim()) return;
    const sent = await post({
      text: JSON.stringify({ type: 'code', code: { language, title: title.trim() || undefined, content } }),
      reply: draft.replyingTo,
      onShown: () => {
        scrollToEndAfterRender('smooth');
        draft.setReplyingTo(null);
      },
    });
    if (!sent) return;
    setOpen(false);
    clear();
  };

  /** A reply from the thread panel leaves the main composer and its reply target alone. */
  const sendThreadReply = (text: string, threadRoot: ChatMessage, threadOnly: boolean) =>
    post({ text, reply: threadRoot, threadOnly });

  const retry = async (message: ChatMessage) => {
    if (
      !selectedIdentity ||
      selectedGroup?.id !== message.groupId ||
      message.deliveryStatus !== 'failed' ||
      !message.clientMessageId ||
      sendingRef.current
    )
      return;
    await whileSending(() => {
      updateMessages(selectedIdentity, current =>
        current.map(item => (item.id === message.id ? { ...item, deliveryStatus: 'sending' } : item)),
      );
      return publish(selectedIdentity, message);
    });
  };

  const discard = (message: ChatMessage) => {
    if (message.deliveryStatus !== 'failed') return;
    updateMessages(selectedIdentity, current => current.filter(item => item.id !== message.id));
  };

  return { sending, publish, sendDraft, sendCode, sendThreadReply, retry, discard };
}

export type MessageSending = ReturnType<typeof useMessageSending>;
