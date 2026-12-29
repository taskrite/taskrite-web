import React from 'react';
import type { User } from '@/context/AuthContext';
import { areMessagesFromSameSender, isMessageFromCurrentUser, normalizeCompareText } from '../utils/chatUserUtils';
import {
  dedupeMessages as dedupeChatMessages,
  mergeCanonicalRefreshMessages as mergeCanonicalChatMessages,
} from '../utils/messages/messageMerging';
import type { ChatMessage } from '../types';

type MaybeMessage = Partial<ChatMessage> | null | undefined;

/** Answers "whose message is this?" for the signed-in user, and merges messages by those answers. */
export function useMessageIdentity(user: User | null, username: string) {
  return React.useMemo(() => {
    const currentUser = user ? { userId: user.userId, username, name: user.name } : null;
    const areSameSender = (first: MaybeMessage, second: MaybeMessage) =>
      areMessagesFromSameSender(first, second, currentUser);
    const comparison = { areSameSender, normalizeCompareText };
    return {
      areSameSender,
      isMessageOwn: (message: MaybeMessage) => isMessageFromCurrentUser(message, currentUser),
      dedupeMessages: (messages: ChatMessage[]) => dedupeChatMessages(messages, comparison),
      /** Merges a page read from the server into the messages already shown. */
      mergeServerMessages: (
        existing: ChatMessage[],
        incoming: ChatMessage[],
        settledClientMessageId?: string,
        options?: { replacePage?: boolean },
      ) => mergeCanonicalChatMessages(existing, incoming, comparison, settledClientMessageId, options),
    };
  }, [user, username]);
}

export type MessageIdentity = ReturnType<typeof useMessageIdentity>;
