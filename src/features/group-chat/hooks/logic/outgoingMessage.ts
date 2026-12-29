import type { User } from '@/context/AuthContext';
import { normalizeCompareText, normalizeCompareUser } from '../../utils/chatUserUtils';
import { findCanonicalMessageMatch, isCanonicalChatMessageId } from '../../utils/messages/messageMerging';
import type { ChatMessage } from '../../types';

type OptimisticMessageInput = {
  idPrefix: string;
  clientMessageId: string;
  groupId: number;
  sender: { user: User | null; username: string };
  text: string;
  reply?: Partial<ChatMessage>;
};

/** The copy of an outgoing message shown until the server confirms it. */
export function createOptimisticMessage({
  idPrefix,
  clientMessageId,
  groupId,
  sender: { user, username },
  text,
  reply,
}: OptimisticMessageInput): ChatMessage {
  return {
    id: `${idPrefix}-${clientMessageId}`,
    groupId,
    clientMessageId,
    userId: user?.userId,
    username,
    name: user?.name,
    message: text,
    sentAt: new Date().toISOString(),
    isRead: false,
    isTemp: true,
    deliveryStatus: 'sending',
    ...reply,
  };
}

/** Replaces the optimistic message (and a live copy that arrived first) with the one the server saved. */
export function confirmSentMessage(messages: ChatMessage[], pending: ChatMessage, saved: ChatMessage): ChatMessage[] {
  const { clientMessageId } = pending;
  const liveCopy = messages.find(message => message.id === saved.id);
  const others = messages.filter(
    message =>
      message.id !== saved.id && (message.clientMessageId !== clientMessageId || isCanonicalChatMessageId(message.id)),
  );
  return [
    ...others,
    {
      ...pending,
      ...saved,
      clientMessageId,
      deliveryStatus: 'sent',
      isRead: Boolean(liveCopy?.isRead || saved.isRead),
      isTemp: false,
      replyToMessageId: saved.replyToMessageId ?? pending.replyToMessageId,
      replyToMessage: saved.replyToMessage ?? pending.replyToMessage,
      replyToUsername: saved.replyToUsername ?? pending.replyToUsername,
      replyToName: saved.replyToName ?? pending.replyToName,
      replyToSurname: saved.replyToSurname ?? pending.replyToSurname,
    },
  ];
}

/** Marks an unconfirmed message as failed, so its row offers to retry or discard it. */
export const markSendFailed = (messages: ChatMessage[], clientMessageId: string): ChatMessage[] =>
  messages.map(message =>
    message.clientMessageId === clientMessageId && !isCanonicalChatMessageId(message.id)
      ? { ...message, deliveryStatus: 'failed' }
      : message,
  );

/** The message with its server id, looked up among freshly loaded messages. */
export const findServerCopy = (message: ChatMessage, candidates: ChatMessage[]) =>
  findCanonicalMessageMatch(message, candidates, { normalizeCompareText, normalizeCompareUser });
