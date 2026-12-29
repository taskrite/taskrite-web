import React from 'react';
import { useChatHub } from '@/context/ChatHubContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate } from '@/i18n';
import { acquireProductGroup } from '@/lib/realtime/productGroupSubscription';
import {
  normalizeSupportTicketChangedPayload,
  shouldHandleSupportTicketChanged,
  type SupportTicketChangedPayload,
} from '../utils/realtime';

type Handlers = {
  /** `isActive` turns false once the subscription that delivered the event is gone. */
  onChange: (change: SupportTicketChangedPayload, isActive: () => boolean) => void;
  /** Called on a reconnect after a drop, when events may have been missed. */
  onResync: (isActive: () => boolean) => void;
};

/** Delivers ticket changes of one workspace; always calls the handlers of the latest render. */
export function useSupportTicketRealtime(currentProductId: number | null, handlers: Handlers) {
  const { connection, isConnected } = useChatHub();
  const { addNotification } = useNotification();
  const { locale } = useI18n();
  // Read through a ref: a new language must not leave and join the product group again.
  const localeRef = React.useRef(locale);
  localeRef.current = locale;
  const latest = React.useRef(handlers);
  latest.current = handlers;

  // The views load their data on mount; only a reconnect after a drop can have missed realtime events.
  const hasConnected = React.useRef(false);
  const missedEvents = React.useRef(false);
  React.useEffect(() => {
    if (!isConnected && hasConnected.current) missedEvents.current = true;
  }, [isConnected]);

  React.useEffect(() => {
    if (!connection || !isConnected || !currentProductId) return;

    const productId = Number(currentProductId);
    const shouldResync = hasConnected.current && missedEvents.current;
    hasConnected.current = true;
    missedEvents.current = false;

    let active = true;
    const isActive = () => active;
    const releaseProduct = acquireProductGroup(connection, productId, error => {
      if (!active) return;
      console.error('Support ticket JoinProductGroup failed', error);
      addNotification(translate(localeRef.current, 'common.liveUpdatesUnavailable'), 'warning', 5000);
    });

    const handleTicketChanged = (raw: unknown) => {
      const change = normalizeSupportTicketChangedPayload(raw);
      if (!active || !change || !shouldHandleSupportTicketChanged(change, productId)) return;
      latest.current.onChange(change, isActive);
    };

    connection.on('SupportTicketChanged', handleTicketChanged);
    if (shouldResync) latest.current.onResync(isActive);

    return () => {
      connection.off('SupportTicketChanged', handleTicketChanged);
      active = false;
      releaseProduct();
    };
  }, [addNotification, connection, currentProductId, isConnected]);
}
