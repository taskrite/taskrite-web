import { useCallback, useEffect, useRef, useState } from 'react';
import type { HubConnection } from '@microsoft/signalr';
import {
  applyPresenceEvent,
  reconcilePresenceSnapshot,
  type PresenceEvent,
  type PresenceState,
  type PresenceStatus,
} from '../utils/presence/presenceState';

/** The hub limits each snapshot request to this many groups. */
const SNAPSHOT_GROUP_LIMIT = 200;

type PresencePayload = { username?: string; isOnline?: boolean; revision?: number; status?: string };
type PresenceSnapshot = {
  revision: number;
  users: Array<{ username: string; isOnline: boolean; status?: string }>;
};

const emptyPresence = (): PresenceState => ({
  revision: 0,
  onlineUsers: new Set(),
  userRevisions: new Map(),
  statuses: new Map(),
});

/** Adds one snapshot response to the presence gathered from the earlier ones. */
function addSnapshot(merged: PresenceState, snapshot: PresenceSnapshot) {
  const chunk = reconcilePresenceSnapshot(snapshot.revision, snapshot.users, []);
  chunk.statuses.forEach((status, name) => {
    merged.statuses.set(name, status);
    merged.userRevisions.set(name, snapshot.revision);
    if (chunk.onlineUsers.has(name)) merged.onlineUsers.add(name);
    else merged.onlineUsers.delete(name);
  });
  merged.revision = Math.max(merged.revision, snapshot.revision);
}

/**
 * Who is online in the joined conversations: a snapshot, kept current by hub events. Events that arrive
 * while a snapshot is read are held back and applied on top of it.
 */
export function useChatPresence(connection: HubConnection | null, isConnected: boolean, joinedGroupIds: number[]) {
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());
  const [statuses, setStatuses] = useState<Map<string, PresenceStatus>>(new Map());
  const [hydrated, setHydrated] = useState(false);
  const presenceRef = useRef<PresenceState>(emptyPresence());
  const heldEventsRef = useRef<PresenceEvent[]>([]);
  const snapshotInFlightRef = useRef(false);

  const publish = useCallback((next: PresenceState) => {
    presenceRef.current = next;
    setOnlineUsers(next.onlineUsers);
    setStatuses(next.statuses);
  }, []);

  useEffect(() => {
    if (!connection || !isConnected) {
      heldEventsRef.current = [];
      snapshotInFlightRef.current = false;
      publish(emptyPresence());
      setHydrated(false);
      return;
    }
    const handle = (raw: PresencePayload, isOnline: boolean) => {
      if (!raw?.username) return;
      const event = { username: raw.username, isOnline, status: raw.status, revision: Number(raw.revision) };
      if (snapshotInFlightRef.current) {
        heldEventsRef.current.push(event);
        return;
      }
      const next = applyPresenceEvent(presenceRef.current, event);
      if (next !== presenceRef.current) publish(next);
    };
    const onOnline = (raw: PresencePayload) => handle(raw, true);
    const onOffline = (raw: PresencePayload) => handle(raw, false);
    connection.on('UserOnline', onOnline);
    connection.on('UserOffline', onOffline);
    return () => {
      connection.off('UserOnline', onOnline);
      connection.off('UserOffline', onOffline);
    };
  }, [connection, isConnected, publish]);

  useEffect(() => {
    if (!connection || !isConnected || joinedGroupIds.length === 0) {
      setHydrated(false);
      snapshotInFlightRef.current = false;
      return;
    }
    snapshotInFlightRef.current = true;
    let cancelled = false;
    // The application provider owns memberships across route changes.
    const loadSnapshot = async () => {
      const merged = emptyPresence();
      for (let offset = 0; offset < joinedGroupIds.length; offset += SNAPSHOT_GROUP_LIMIT) {
        const snapshot = await connection.invoke<PresenceSnapshot>(
          'GetPresenceSnapshot',
          joinedGroupIds.slice(offset, offset + SNAPSHOT_GROUP_LIMIT),
        );
        if (cancelled) return;
        addSnapshot(merged, snapshot);
      }
      const held = heldEventsRef.current.sort((left, right) => left.revision - right.revision);
      heldEventsRef.current = [];
      publish(held.reduce(applyPresenceEvent, merged));
      setHydrated(true);
    };
    void loadSnapshot()
      .catch(() => {
        if (!cancelled) setHydrated(false);
      })
      .finally(() => {
        if (!cancelled) snapshotInFlightRef.current = false;
      });
    return () => {
      cancelled = true;
    };
  }, [connection, isConnected, joinedGroupIds, publish]);

  const statusOf = (username?: string): PresenceStatus => {
    if (!username) return 'unknown';
    return statuses.get(username) ?? (hydrated ? 'offline' : 'unknown');
  };

  return { onlineUsers, statuses, hydrated, statusOf };
}

export type ChatPresence = ReturnType<typeof useChatPresence>;
