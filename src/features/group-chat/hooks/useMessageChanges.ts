import { useState } from 'react';
import type { HubConnection } from '@microsoft/signalr';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import type { ChatMessage } from '../types';
import { conversationIdentity } from './logic/conversationList';
import { ChatMessageChangeError, useChatMessageLifecycle } from './useChatMessageLifecycle';
import type { MessageStore } from './useMessageStore';

type MessageEdit = { message: ChatMessage; saving: boolean; error: string | null };

const FAILURE_TEXTS: Record<number, string | undefined> = {
  409: 'ui.chatMessageLifecycle.conflict',
  501: 'ui.chatMessageLifecycle.notAvailable',
};

/** Editing and deleting a message through their dialogs, and applying the changes others make. */
export function useMessageChanges(connection: HubConnection | null, updateMessages: MessageStore['updateMessages']) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const [edit, setEdit] = useState<MessageEdit | null>(null);
  const [deleting, setDeleting] = useState<ChatMessage | null>(null);
  const { editMessage, deleteMessage } = useChatMessageLifecycle({
    connection,
    getConversationIdentityFromGroupId: conversationIdentity,
    setConversationMessages: updateMessages,
  });

  const failureText = (error: unknown) => {
    const known = error instanceof ChatMessageChangeError ? FAILURE_TEXTS[error.status] : undefined;
    return translate(locale, known ?? 'ui.chatMessageLifecycle.failed');
  };

  const saveEdit = async (text: string) => {
    if (!edit) return;
    setEdit(current => current && { ...current, saving: true, error: null });
    try {
      await editMessage(edit.message, text);
      setEdit(null);
    } catch (error) {
      setEdit(current => current && { ...current, saving: false, error: failureText(error) });
    }
  };
  const confirmDelete = async () => {
    if (!deleting) return;
    try {
      await deleteMessage(deleting);
      addNotification(translate(locale, 'ui.chatMessageLifecycle.deleteSuccess'), 'success');
    } catch (error) {
      addNotification(failureText(error), 'error');
    } finally {
      setDeleting(null);
    }
  };

  return {
    edit,
    startEdit: (message: ChatMessage) => setEdit({ message, saving: false, error: null }),
    cancelEdit: () => setEdit(null),
    saveEdit,
    deleting,
    startDelete: (message: ChatMessage) => setDeleting(message),
    cancelDelete: () => setDeleting(null),
    confirmDelete,
  };
}

export type MessageChanges = ReturnType<typeof useMessageChanges>;
