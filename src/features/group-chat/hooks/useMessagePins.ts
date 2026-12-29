import React from 'react';
import type { HubConnection } from '@microsoft/signalr';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import type { ChatMessage } from '../types';
import { suggestedPins } from './logic/sharedContent';
import { usePinnedMessages, type PinnedMessage } from './usePinnedMessages';

const FAILURE_TEXTS: Record<string, string | undefined> = {
  limit: 'chatPins.limit',
  unavailable: 'chatPins.unavailable',
};

const asMessage = (pin: PinnedMessage): ChatMessage => ({
  id: pin.messageId,
  groupId: pin.groupId,
  userId: pin.userId,
  username: pin.username,
  name: pin.name ?? undefined,
  surname: pin.surname ?? undefined,
  message: pin.message,
  sentAt: pin.sentAt,
  isRead: true,
});

/** Messages pinned for everyone in the conversation, with the outcome of each change told to the user. */
export function useMessagePins(connection: HubConnection | null, groupId: number | undefined, messages: ChatMessage[]) {
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  const { pins, pinnedIds, available, setPinned } = usePinnedMessages(connection, groupId);

  const toggle = async (messageId: string) => {
    const pinning = !pinnedIds.has(messageId);
    const failure = await setPinned(messageId, pinning);
    if (failure) addNotification(translate(locale, FAILURE_TEXTS[failure] ?? 'chatPins.failed'), 'error');
    else addNotification(translate(locale, pinning ? 'chatPins.pinned' : 'chatPins.unpinned'), 'success');
  };
  /** From the pinned bar: the message leaving the bar is confirmation enough. */
  const unpin = async (messageId: string) => {
    if (await setPinned(messageId, false)) addNotification(translate(locale, 'chatPins.failed'), 'error');
  };

  const shownInDetails = React.useMemo(
    () => (available ? pins.map(asMessage) : suggestedPins(messages)),
    [available, messages, pins],
  );

  return { pins, pinnedIds, available, toggle, unpin, shownInDetails };
}

export type MessagePins = ReturnType<typeof useMessagePins>;
