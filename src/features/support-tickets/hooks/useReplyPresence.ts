import React from 'react';
import { useChatHub } from '@/context/ChatHubContext';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';

/** Advisory only. No text, names, user IDs or recipient scope are sent to the hub. */
export function useReplyPresence(productId: number, ticketId: number | null, enabled: boolean) {
  const { connection, isConnected } = useChatHub();
  const [other, setOther] = React.useState(false);
  const interaction = React.useRef(0);
  const heartbeat = React.useRef<(() => void) | null>(null);
  const typing = React.useCallback(() => {
    interaction.current = Date.now();
    heartbeat.current?.();
  }, []);
  const stop = React.useCallback(() => {
    interaction.current = 0;
    heartbeat.current?.();
  }, []);
  React.useEffect(() => {
    setOther(false);
    interaction.current = 0;
    if (!connection || !isConnected || !enabled || !ticketId) return;
    let disposed = false,
      inFlight = false,
      unavailable = false,
      lastWrite = 0,
      revision = 0;
    const read = async () => {
      if (disposed || unavailable || inFlight || document.visibilityState !== 'visible') return;
      const composing = interaction.current > 0 && Date.now() - interaction.current < 30000;
      // Immediate input bursts coalesce; active heartbeats renew the server's 45-second TTL.
      if (composing && Date.now() - lastWrite < 10000) return;
      const generation = revision;
      inFlight = true;
      try {
        const value = await connection.invoke<boolean>(
          'SupportReplyPresence',
          productId,
          ticketId,
          composing ? true : null,
        );
        if (!disposed && generation === revision) setOther(value === true);
        if (composing) lastWrite = Date.now();
      } catch {
        unavailable = true;
        if (!disposed) setOther(false);
      } finally {
        inFlight = false;
      }
    };
    const clear = () => {
      revision++;
      interaction.current = 0;
      lastWrite = 0;
      setOther(false);
      void connection.invoke('SupportReplyPresence', productId, ticketId, false).catch(() => undefined);
    };
    heartbeat.current = () => (interaction.current ? void read() : clear());
    const visibility = () => {
      if (document.visibilityState !== 'visible') clear();
      else void read();
    };
    const revoke = () => {
      disposed = true;
      clear();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', clear);
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, revoke);
    const timer = window.setInterval(() => void read(), 15000);
    void read();
    return () => {
      disposed = true;
      revision++;
      heartbeat.current = null;
      interaction.current = 0;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', clear);
      window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, revoke);
      void connection.invoke('SupportReplyPresence', productId, ticketId, false).catch(() => undefined);
    };
  }, [connection, isConnected, productId, ticketId, enabled]);
  return { other: enabled && other, typing, stop };
}
