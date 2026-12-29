import React from 'react';
import { useChatHub } from '@/context/ChatHubContext';
import { field } from '@/lib/api/payload';
import { acquireProductGroup } from '@/lib/realtime/productGroupSubscription';
import type { LoadBacklogSprints } from './useBacklogSprints';

const TASK_EVENTS = ['TaskCreated', 'TaskUpdated', 'TaskDeleted', 'TaskOrderChanged'];
const SPRINT_EVENTS = ['SprintCreated', 'SprintActivated', 'SprintCompleted', 'SprintUpdated'];
/** One user action often raises several events; they share one refresh. */
const REFRESH_DELAY_MS = 150;

/** Refreshes on task and sprint events of the product, on window focus and after a lost connection returns. */
export function useBacklogRealtime({
  productId,
  loadSprints,
  refreshTasks,
}: {
  productId: number | null;
  loadSprints: LoadBacklogSprints;
  /** Must be stable. */
  refreshTasks: () => void;
}) {
  const { connection, isConnected } = useChatHub();
  // Subscriptions must not re-run (and refetch) just because loadSprints got a new identity.
  const loadSprintsRef = React.useRef(loadSprints);
  loadSprintsRef.current = loadSprints;
  // Events may have been missed only while the hub was actually disconnected after a first connection.
  // Re-running the effect (StrictMode remount, dependency identity changes) is not a reconnect.
  const hasConnectedRef = React.useRef(false);
  const missedEventsRef = React.useRef(false);

  React.useEffect(() => {
    if (!isConnected && hasConnectedRef.current) missedEventsRef.current = true;
  }, [isConnected]);

  React.useEffect(() => {
    if (!connection || !isConnected || !productId) return;
    const releaseProductGroup = acquireProductGroup(connection, productId);
    let timer: ReturnType<typeof setTimeout> | null = null;
    const queueTaskRefresh = (payload?: unknown) => {
      const eventProductId = Number(field(payload, 'productId', 'ProductId') ?? productId);
      if (eventProductId !== productId || timer) return;
      timer = setTimeout(() => {
        timer = null;
        refreshTasks();
      }, REFRESH_DELAY_MS);
    };
    const refreshAll = (payload?: unknown) => {
      queueTaskRefresh(payload);
      void loadSprintsRef.current(true);
    };
    const onFocus = () => refreshAll();

    TASK_EVENTS.forEach(event => connection.on(event, queueTaskRefresh));
    SPRINT_EVENTS.forEach(event => connection.on(event, refreshAll));
    window.addEventListener('focus', onFocus);
    if (hasConnectedRef.current && missedEventsRef.current) {
      missedEventsRef.current = false;
      refreshAll();
    }
    hasConnectedRef.current = true;
    return () => {
      if (timer) clearTimeout(timer);
      TASK_EVENTS.forEach(event => connection.off(event, queueTaskRefresh));
      SPRINT_EVENTS.forEach(event => connection.off(event, refreshAll));
      window.removeEventListener('focus', onFocus);
      releaseProductGroup();
    };
  }, [connection, isConnected, productId, refreshTasks]);
}
