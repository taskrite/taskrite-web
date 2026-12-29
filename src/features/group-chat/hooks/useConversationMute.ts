import React from 'react';
import type { HubConnection } from '@microsoft/signalr';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import type { ChatGroup } from '../types';
import type { ConversationStore } from './useConversationStore';
import { setConversationMuted } from './usePinnedMessages';

/** Muting is the current user's own choice; the hub reports it to their other devices. */
export function useConversationMute(
  connection: HubConnection | null,
  patchConversation: ConversationStore['patchConversation'],
) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();

  React.useEffect(() => {
    if (!connection) return;
    const handler = (raw: { conversationId?: unknown; isMuted?: unknown } | null) => {
      const id = Number(raw?.conversationId);
      if (Number.isSafeInteger(id) && id > 0 && typeof raw?.isMuted === 'boolean')
        patchConversation(id, { isMuted: raw.isMuted });
    };
    connection.on('ConversationMuteChanged', handler);
    return () => connection.off('ConversationMuteChanged', handler);
  }, [connection, patchConversation]);

  return React.useCallback(
    async (group: ChatGroup) => {
      const isMuted = await setConversationMuted(group.id, !group.isMuted);
      if (isMuted === null) addNotification(translate(locale, 'chatNavigation.muteFailed'), 'error');
      else patchConversation(group.id, { isMuted });
    },
    [addNotification, locale, patchConversation],
  );
}
