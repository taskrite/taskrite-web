import React from 'react';
import type { HubConnection } from '@microsoft/signalr';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { isCanonicalChatMessageId } from '../utils/messages/messageMerging';
import { parseEmbedMessage } from '../utils/messages/messageFormatting';
import type { ChatMessage } from '../types';

export type ChatMessageChange = {
  id: string;
  groupId: number;
  message: string;
  editedAt?: string | null;
  deletedAt?: string | null;
};

export const MAX_CHAT_MESSAGE_LENGTH = 500;

/** Own, saved, plain-text messages that are not deleted can be edited or deleted. */
export function canChangeChatMessage(message: ChatMessage, isOwn: boolean): boolean {
  return (
    isOwn &&
    isCanonicalChatMessageId(message.id) &&
    !message.deletedAt &&
    !parseEmbedMessage(message.message) &&
    message.message.trim().length > 0
  );
}

/** Applies an edit/delete to a conversation's messages, including replies that quote the changed message. */
export function applyChatMessageChange(messages: ChatMessage[], change: ChatMessageChange): ChatMessage[] {
  let changed = false;
  const next = messages.map(message => {
    if (message.id === change.id) {
      changed = true;
      return {
        ...message,
        message: change.deletedAt ? '' : change.message,
        editedAt: change.editedAt ?? message.editedAt,
        deletedAt: change.deletedAt ?? message.deletedAt,
        reactions: change.deletedAt ? [] : message.reactions,
      };
    }
    if (String(message.replyToMessageId ?? '') === change.id) {
      changed = true;
      return { ...message, replyToMessage: change.deletedAt ? '' : change.message };
    }
    return message;
  });
  return changed ? next : messages;
}

function readChange(raw: unknown): ChatMessageChange | null {
  const value = (raw ?? {}) as Record<string, unknown>;
  const id = String(value.id ?? value.Id ?? '');
  const groupId = Number(value.groupId ?? value.GroupId ?? 0);
  if (!id || !groupId) return null;
  return {
    id,
    groupId,
    message: String(value.message ?? value.Message ?? ''),
    editedAt: (value.editedAt ?? value.EditedAt ?? null) as string | null,
    deletedAt: (value.deletedAt ?? value.DeletedAt ?? null) as string | null,
  };
}

/** HTTP status of a failed edit/delete, so the page can show the matching message. */
export class ChatMessageChangeError extends Error {
  constructor(public readonly status: number) {
    super(`Chat message change failed (${status})`);
  }
}

async function send(method: 'PUT' | 'DELETE', messageId: string, body?: unknown): Promise<ChatMessageChange> {
  const response = await authFetch(`${API_URLS.baseurl}/api/chat/messages/${encodeURIComponent(messageId)}`, {
    method,
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) throw new ChatMessageChangeError(response.status);
  const change = readChange(await response.json().catch(() => null));
  if (!change) throw new ChatMessageChangeError(500);
  return change;
}

/**
 * Edit/delete of the user's own chat messages plus the realtime "MessageUpdated" event, so every open
 * conversation (the author's other tabs and the other members) shows the same text.
 */
export function useChatMessageLifecycle({
  connection,
  getConversationIdentityFromGroupId,
  setConversationMessages,
}: {
  connection: HubConnection | null;
  getConversationIdentityFromGroupId: (groupId: unknown) => string | null;
  setConversationMessages: (identity: string | null, updater: (current: ChatMessage[]) => ChatMessage[]) => void;
}) {
  const apply = React.useCallback(
    (change: ChatMessageChange) => {
      setConversationMessages(getConversationIdentityFromGroupId(change.groupId), messages =>
        applyChatMessageChange(messages, change),
      );
    },
    [getConversationIdentityFromGroupId, setConversationMessages],
  );

  React.useEffect(() => {
    if (!connection) return;
    const handler = (raw: unknown) => {
      const change = readChange(raw);
      if (change) apply(change);
    };
    connection.on('MessageUpdated', handler);
    return () => connection.off('MessageUpdated', handler);
  }, [apply, connection]);

  const editMessage = React.useCallback(
    async (message: ChatMessage, text: string) => {
      apply(await send('PUT', message.id, { message: text }));
    },
    [apply],
  );
  const deleteMessage = React.useCallback(
    async (message: ChatMessage) => {
      apply(await send('DELETE', message.id));
    },
    [apply],
  );

  return { editMessage, deleteMessage };
}
