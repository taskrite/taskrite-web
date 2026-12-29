import { useEffect, useState } from 'react';
import type { HubConnection } from '@microsoft/signalr';

type TypingEvent = { groupId: number; username: string; isTyping: boolean };

export function useConversationTyping(
  connection: HubConnection | null,
  isConnected: boolean,
  username: string,
  productId: number | null | undefined,
) {
  const [typingByGroup, setTypingByGroup] = useState<Map<number, Set<string>>>(new Map());

  useEffect(() => {
    setTypingByGroup(new Map());
    if (!connection || !isConnected) return;
    const timers = new Map<string, ReturnType<typeof setTimeout>>();
    const update = (groupId: number, name: string, isTyping: boolean) => {
      setTypingByGroup(previous => {
        const next = new Map(previous);
        const users = new Set(next.get(groupId));
        if (isTyping) users.add(name);
        else users.delete(name);
        if (users.size) next.set(groupId, users);
        else next.delete(groupId);
        return next;
      });
    };
    const handleTyping = (event: TypingEvent) => {
      if (
        !event ||
        !Number.isSafeInteger(event.groupId) ||
        event.groupId <= 0 ||
        !event.username ||
        event.username === username
      )
        return;
      const key = JSON.stringify([event.groupId, event.username]);
      const previousTimer = timers.get(key);
      if (previousTimer) clearTimeout(previousTimer);
      timers.delete(key);
      update(event.groupId, event.username, event.isTyping);
      if (event.isTyping) {
        timers.set(
          key,
          setTimeout(() => {
            timers.delete(key);
            update(event.groupId, event.username, false);
          }, 5000),
        );
      }
    };
    connection.on('UserTyping', handleTyping);
    return () => {
      connection.off('UserTyping', handleTyping);
      timers.forEach(clearTimeout);
    };
  }, [connection, isConnected, username, productId]);

  return typingByGroup;
}
