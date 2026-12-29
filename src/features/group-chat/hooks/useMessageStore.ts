import React from 'react';
import { updateConversationBucket } from '../utils/reactions/reactionState';
import type { ChatMessage } from '../types';
import { conversationIdentity } from './logic/conversationList';

const NO_MESSAGES: ChatMessage[] = [];

/** Loaded messages per conversation, and why the open conversation could not be read. */
export function useMessageStore(selectedGroupId: number | null) {
  const [messagesByConversation, setMessagesByConversation] = React.useState<Record<string, ChatMessage[]>>({});
  const [failure, setFailure] = React.useState<{ status?: number } | null>(null);
  const selectedIdentity = conversationIdentity(selectedGroupId);
  const messages = (selectedIdentity && messagesByConversation[selectedIdentity]) || NO_MESSAGES;

  const updateMessages = React.useCallback(
    (identity: string | null, updater: (current: ChatMessage[]) => ChatMessage[]) => {
      if (!identity) return;
      setMessagesByConversation(current => updateConversationBucket(current, identity, updater));
    },
    [],
  );
  const clearMessages = React.useCallback((identity: string | null) => {
    if (!identity) return;
    setMessagesByConversation(current => ({ ...current, [identity]: [] }));
  }, []);

  return { messagesByConversation, messages, selectedIdentity, failure, setFailure, updateMessages, clearMessages };
}

export type MessageStore = ReturnType<typeof useMessageStore>;
