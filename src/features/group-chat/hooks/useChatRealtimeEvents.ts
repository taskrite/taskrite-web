import { useCallback, useEffect, useRef } from 'react';
import type { HubConnection } from '@microsoft/signalr';
import type { User } from '@/context/AuthContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { text } from '@/lib/api/payload';
import { normalizeSignalRReaction } from '../api/messageNormalization';
import { parseEmbedMessage } from '../utils/messages/messageFormatting';
import { isCanonicalChatMessageId } from '../utils/messages/messageMerging';
import type { ChatMessage, RawChatMessage } from '../types';
import { toChatMessage } from './logic/chatPayloads';
import {
  applyMessageToConversations,
  conversationIdentity,
  messageConversationIdentity,
} from './logic/conversationList';
import { mergeIncomingMessage, reactToIncomingMessage } from './logic/incomingMessage';
import type { ConversationStore } from './useConversationStore';
import type { FeedScroll } from './useFeedScroll';
import type { PollSummary } from './useGroupPolls';
import type { MessageIdentity } from './useMessageIdentity';
import type { MessageStore } from './useMessageStore';
import type { ReadReceipts } from './useReadReceipts';

/** Message ids already counted, so a redelivered message is not counted twice. */
const PROCESSED_LIMIT = 500;
/** A message that arrives without its server id is settled by reading the page again. */
const SETTLE_DELAY_MS = 350;

// Hub payloads are untyped at the wire; each handler narrows its own argument.
type HubHandler = (...args: unknown[]) => void;

type ChatRealtimeEventsOptions = {
  connection: HubConnection | null;
  user: User | null;
  username: string;
  conversations: ConversationStore;
  store: MessageStore;
  invalidateReaction: (messageId: string) => void;
  identity: MessageIdentity;
  feed: FeedScroll;
  receipts: ReadReceipts;
  refreshMessages: (groupId: number) => Promise<unknown>;
  reloadSharedItems: (groupId: number) => Promise<unknown>;
  addPoll: (poll: PollSummary) => void;
};

/** True the first time a message is seen. Messages without a server id cannot be told apart and always count. */
function useFirstDelivery() {
  const processedRef = useRef<Set<string>>(new Set());
  return useCallback((message: ChatMessage): boolean => {
    if (!isCanonicalChatMessageId(message.id)) return true;
    const processed = processedRef.current;
    const key = `${message.groupId}:${message.id}`;
    if (processed.has(key)) return false;
    processed.add(key);
    if (processed.size > PROCESSED_LIMIT) processed.delete(processed.values().next().value as string);
    return true;
  }, []);
}

/** Applies what the hub reports to the conversation list, the open conversation and the unread state. */
export function useChatRealtimeEvents({
  connection,
  user,
  username,
  conversations: { activeConversationIdRef, setGroups, markReadLocally },
  store: { messages, selectedIdentity, updateMessages },
  invalidateReaction,
  identity: { isMessageOwn, dedupeMessages },
  feed: { isNearBottomRef, queueScrollToEnd, runQueuedScroll, countNewBelow },
  receipts: { isReaderPresent, markRead },
  refreshMessages,
  reloadSharedItems,
  addPoll,
}: ChatRealtimeEventsOptions) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const isFirstDelivery = useFirstDelivery();
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const messageCount = messages.length;

  useEffect(() => {
    if (!connection) return;
    const listeners: Array<[string, HubHandler]> = [];
    const listen = <Args extends unknown[]>(event: string, typedHandler: (...args: Args) => void) => {
      const handler = typedHandler as HubHandler;
      listeners.push([event, handler]);
      connection.on(event, handler);
    };
    const cancelSettle = () => {
      if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    };

    listen('ReceiveMessage', (raw: RawChatMessage) => {
      const message: ChatMessage = { ...toChatMessage(raw), deliveryStatus: 'sent' };
      const identity = messageConversationIdentity(message);
      if (!identity) return;
      const isOwn = isMessageOwn(message);
      const isActive = conversationIdentity(activeConversationIdRef.current) === identity;
      const { followsFeed, countsAsNewBelow, countsAsUnread } = reactToIncomingMessage({
        isOwn,
        isActive,
        readerPresent: isReaderPresent(),
        wasNearBottom: isNearBottomRef.current,
        firstDelivery: isFirstDelivery(message),
      });
      if (isOwn) {
        message.username = username;
        if (!message.userId && user?.userId) message.userId = Number(user.userId);
        // The signed-in User only carries a display name (no surname field).
        if (!message.name && user?.name) message.name = user.name;
      }

      updateMessages(identity, current =>
        dedupeMessages(mergeIncomingMessage(current, message, { username, isMessageOwn })),
      );
      if (followsFeed) queueScrollToEnd(messageCount === 0 ? 'auto' : 'smooth');
      else if (countsAsNewBelow) countNewBelow();
      runQueuedScroll();

      const embedType = parseEmbedMessage(message.message)?.type;
      if (isActive && (embedType === 'task' || embedType === 'support_ticket')) void reloadSharedItems(message.groupId);
      setGroups(current => applyMessageToConversations(current, message, { countsAsUnread, isActive }));
      if (followsFeed && isActive) markRead(message.groupId);

      if (isActive && !isCanonicalChatMessageId(message.id)) {
        cancelSettle();
        settleTimerRef.current = setTimeout(() => void refreshMessages(message.groupId), SETTLE_DELAY_MS);
      }
    });

    listen('MessagesRead', (groupId: number, readerUsername: string) => {
      if (readerUsername === username) return;
      updateMessages(conversationIdentity(groupId), current =>
        current.map(message =>
          message.groupId === groupId && isMessageOwn(message) && isCanonicalChatMessageId(message.id)
            ? { ...message, isRead: true }
            : message,
        ),
      );
      if (groupId === activeConversationIdRef.current) markReadLocally(groupId);
    });

    listen('ReactionUpdated', (raw: unknown) => {
      if (selectedIdentity) invalidateReaction(normalizeSignalRReaction(raw).messageId);
    });

    listen('PollCreated', (poll: PollSummary) => {
      addPoll(poll);
      addNotification(
        translate(locale, 'ui.groupChatPage.pollCreated', { name: poll.createdBy, question: poll.question }),
        'info',
      );
    });
    listen('PollVoted', (raw: unknown) => {
      addNotification(translate(locale, 'ui.groupChatPage.pollVoted', { name: text(raw, ['username']) }), 'info');
    });
    listen('PollVoteRemoved', (raw: unknown) => {
      addNotification(translate(locale, 'ui.groupChatPage.pollVoteRemoved', { name: text(raw, ['username']) }), 'info');
    });

    return () => {
      listeners.forEach(([event, handler]) => connection.off(event, handler));
      cancelSettle();
    };
  }, [
    activeConversationIdRef,
    addNotification,
    locale,
    addPoll,
    connection,
    countNewBelow,
    dedupeMessages,
    invalidateReaction,
    isFirstDelivery,
    isMessageOwn,
    isNearBottomRef,
    isReaderPresent,
    markRead,
    markReadLocally,
    messageCount,
    queueScrollToEnd,
    refreshMessages,
    reloadSharedItems,
    runQueuedScroll,
    selectedIdentity,
    setGroups,
    updateMessages,
    user,
    username,
  ]);
}
