import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { normalizeCompareText, normalizeCompareUser } from '../../utils/chatUserUtils';
import { isCanonicalChatMessageId } from '../../utils/messages/messageMerging';
import type { ChatMessage } from '../../types';

/** Without a shared client id, an own message and its echo must be this close in time to be the same one. */
const ECHO_WINDOW_MS = 15_000;

type MessageOwnership = {
  username: string;
  isMessageOwn: (message: ChatMessage) => boolean;
};

const sentTime = (message: ChatMessage) => (message.sentAt ? parseBusinessTimestamp(message.sentAt).getTime() : 0);

function hasSameSender(first: ChatMessage, second: ChatMessage): boolean {
  if (first.userId && second.userId && Number(first.userId) === Number(second.userId)) return true;
  return Boolean(
    first.username && second.username && normalizeCompareUser(first.username) === normalizeCompareUser(second.username),
  );
}

function hasSameContent(first: ChatMessage, second: ChatMessage): boolean {
  const left = normalizeCompareText(first.message);
  const right = normalizeCompareText(second.message);
  return Boolean(left && right && (left.includes(right) || right.includes(left)));
}

/** `incoming` is the server's copy of the not yet confirmed `local` message. */
export function isServerEchoOf(local: ChatMessage, incoming: ChatMessage): boolean {
  if (local.groupId !== incoming.groupId || !hasSameSender(local, incoming)) return false;
  if (local.clientMessageId || incoming.clientMessageId) return local.clientMessageId === incoming.clientMessageId;
  const localTime = sentTime(local);
  const incomingTime = sentTime(incoming);
  return Boolean(
    localTime && incomingTime && Math.abs(localTime - incomingTime) < ECHO_WINDOW_MS && hasSameContent(local, incoming),
  );
}

/** What is already known about a message wins over the live copy, except for the text and the server's id. */
function settle(known: ChatMessage, incoming: ChatMessage, username: string): ChatMessage {
  return {
    ...incoming,
    clientMessageId: known.clientMessageId ?? incoming.clientMessageId,
    userId: known.userId ?? incoming.userId,
    username,
    name: known.name ?? incoming.name,
    surname: known.surname ?? incoming.surname,
    isRead: Boolean(known.isRead || incoming.isRead),
    deliveryStatus: 'sent',
  };
}

const replaceAt = (messages: ChatMessage[], index: number, message: ChatMessage) =>
  messages.map((current, position) => (position === index ? message : current));

/**
 * Puts a live message into a loaded conversation: it replaces the optimistic copy it confirms, updates the
 * message when it is already there, or goes to the end.
 */
export function mergeIncomingMessage(
  messages: ChatMessage[],
  incoming: ChatMessage,
  { username, isMessageOwn }: MessageOwnership,
): ChatMessage[] {
  const knownUsername = (known: ChatMessage) => (isMessageOwn(known) ? username : known.username || incoming.username);

  const optimisticIndex = messages.findIndex(message => message.isTemp && isServerEchoOf(message, incoming));
  if (optimisticIndex !== -1) {
    const known = messages[optimisticIndex];
    return replaceAt(
      messages,
      optimisticIndex,
      settle(known, incoming, isMessageOwn(known) ? username : incoming.username),
    );
  }

  const unconfirmedIndex = messages.findIndex(
    message => !isCanonicalChatMessageId(message.id) && isServerEchoOf(message, incoming),
  );
  if (unconfirmedIndex !== -1) {
    const known = messages[unconfirmedIndex];
    return replaceAt(messages, unconfirmedIndex, settle(known, incoming, knownUsername(known)));
  }

  if (messages.some(message => message.id === incoming.id))
    return messages.map(message =>
      message.id === incoming.id ? { ...message, ...settle(message, incoming, knownUsername(message)) } : message,
    );

  return [...messages, { ...incoming, deliveryStatus: 'sent' }];
}

export type IncomingMessageContext = {
  isOwn: boolean;
  /** Its conversation is the selected one. */
  isActive: boolean;
  /** The window is focused and visible. */
  readerPresent: boolean;
  /** The reader was at the end of the feed before the message was added. */
  wasNearBottom: boolean;
  /** False when the hub delivers the same message again. */
  firstDelivery: boolean;
};

/** How the page reacts to a message that arrived over the hub. */
export function reactToIncomingMessage(context: IncomingMessageContext) {
  const { isOwn, isActive, readerPresent, wasNearBottom, firstDelivery } = context;
  const seen = isActive && readerPresent;
  return {
    followsFeed: isOwn || (seen && wasNearBottom),
    countsAsNewBelow: !isOwn && seen && !wasNearBottom,
    countsAsUnread: !isOwn && firstDelivery && !seen,
  };
}
