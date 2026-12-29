import React from 'react';
import API_URLS from '@/config/apiConfig';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { authDelete, authPost } from '@/lib/api/apiClient';
import { ensureApiSuccess, getApiErrorMessage, logApiFailure } from '@/lib/api/apiErrors';
import type { ChatGroup } from '../types';
import { fetchConversations } from './logic/chatRequests';
import { normalizeConversations, patchConversationIn } from './logic/conversationList';
import { isPinRefused, MAX_PINNED_CONVERSATIONS, nextPinOrder, writeLocalPins } from './logic/conversationPins';
import type { ConversationStore } from './useConversationStore';

/** Pins conversations to the top of the list. The change shows at once and is also kept on this device. */
export function useConversationPins(
  productId: number | undefined,
  pinsStorageKey: string | null,
  { groups, setGroups, setSelectedGroup, patchConversation }: ConversationStore,
) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const [busyConversationId, setBusyConversationId] = React.useState<number | null>(null);

  const togglePin = React.useCallback(
    async (group: ChatGroup) => {
      if (!productId) return;
      const conversations = normalizeConversations(groups);
      const isPinned = !group.isPinned;
      if (isPinned && conversations.filter(item => item.isPinned).length >= MAX_PINNED_CONVERSATIONS) {
        addNotification(translate(locale, 'ui.groupChatPage.canPinUp7'), 'warning');
        return;
      }
      const patch = { isPinned, pinOrder: isPinned ? nextPinOrder(conversations) : null };
      const optimistic = patchConversationIn(conversations, group.id, patch);

      let isSaved = false;
      setBusyConversationId(group.id);
      setGroups(optimistic);
      patchConversation(group.id, patch);
      writeLocalPins(pinsStorageKey, optimistic);
      try {
        const response = isPinned
          ? await authPost(API_URLS.chatPinConversation(group.id), { productId })
          : await authDelete(API_URLS.chatUnpinConversation(group.id));
        await ensureApiSuccess(response, 'message.send');
        isSaved = true;
        const refreshed = await fetchConversations(productId, pinsStorageKey);
        setGroups(refreshed);
        setSelectedGroup(current => current && (refreshed.find(item => item.id === current.id) ?? current));
      } catch (error) {
        logApiFailure('Error updating conversation pin state:', error);
        if (!isSaved && isPinRefused(error)) {
          patchConversation(group.id, { isPinned: group.isPinned, pinOrder: group.pinOrder });
          writeLocalPins(pinsStorageKey, conversations);
          addNotification(getApiErrorMessage(error, { locale, operation: 'message.send' }), 'error');
          return;
        }
        addNotification(translate(locale, 'ui.groupChatPage.pinStateWasSaved'), 'info');
      } finally {
        setBusyConversationId(null);
      }
    },
    [addNotification, groups, locale, patchConversation, pinsStorageKey, productId, setGroups, setSelectedGroup],
  );

  return { busyConversationId, togglePin };
}
