import { useCallback, useEffect, useRef } from 'react';
import type { HubConnection } from '@microsoft/signalr';

/** Without another keystroke the others stop seeing "typing" after this long. */
const TYPING_TIMEOUT_MS = 2000;

/** Tells the other members of the conversation that the user is typing, and when they stopped. */
export function useTypingSignal(connection: HubConnection | null, isConnected: boolean, groupId: number | null) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const send = useCallback(
    (targetId: number, isTyping: boolean) => {
      void connection?.invoke('SendTypingIndicator', targetId, isTyping).catch(() => {});
    },
    [connection],
  );
  const cancelTimer = useCallback(() => {
    const wasTyping = timerRef.current !== null;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    return wasTyping;
  }, []);

  /** Takes the composer's current text: an empty one ends the signal. */
  const signalTyping = (text: string) => {
    if (!connection || !isConnected || !groupId) return;
    cancelTimer();
    if (!text.trim()) {
      send(groupId, false);
      return;
    }
    send(groupId, true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      send(groupId, false);
    }, TYPING_TIMEOUT_MS);
  };

  const stopTyping = useCallback(
    (targetId: number) => {
      if (cancelTimer()) send(targetId, false);
    },
    [cancelTimer, send],
  );

  useEffect(
    () => () => {
      if (groupId) stopTyping(groupId);
      else cancelTimer();
    },
    [cancelTimer, groupId, stopTyping],
  );

  return { signalTyping, stopTyping };
}

export type TypingSignal = ReturnType<typeof useTypingSignal>;
