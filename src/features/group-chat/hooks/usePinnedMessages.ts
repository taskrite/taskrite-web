import React from 'react';
import type { HubConnection } from '@microsoft/signalr';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';

export type PinnedMessage = {
  messageId: string;
  groupId: number;
  message: string;
  userId: number;
  username: string;
  name?: string | null;
  surname?: string | null;
  sentAt: string;
  pinnedBy: number;
  pinnedByName: string;
  pinnedAt: string;
};

/** Why a pin or unpin did not go through, so the page can say so. */
export type PinFailure = 'limit' | 'unavailable' | 'failed';

const pinnedUrl = (groupId: number) => `${API_URLS.baseurl}/api/chat/conversations/${groupId}/pinned-messages`;
const pinUrl = (messageId: string) => `${API_URLS.baseurl}/api/chat/messages/${encodeURIComponent(messageId)}/pin`;

function readPin(raw: unknown): PinnedMessage | null {
  const value = (raw ?? {}) as Record<string, unknown>;
  const messageId = String(value.messageId ?? '');
  const groupId = Number(value.groupId);
  if (!/^\d+$/.test(messageId) || !Number.isSafeInteger(groupId) || groupId <= 0) return null;
  return {
    messageId,
    groupId,
    message: typeof value.message === 'string' ? value.message : '',
    userId: Number(value.userId) || 0,
    username: typeof value.username === 'string' ? value.username : '',
    name: typeof value.name === 'string' ? value.name : null,
    surname: typeof value.surname === 'string' ? value.surname : null,
    sentAt: typeof value.sentAt === 'string' ? value.sentAt : '',
    pinnedBy: Number(value.pinnedBy) || 0,
    pinnedByName: typeof value.pinnedByName === 'string' ? value.pinnedByName : '',
    pinnedAt: typeof value.pinnedAt === 'string' ? value.pinnedAt : '',
  };
}

/**
 * Messages pinned to the top of a conversation, newest pin first. Any member can pin or unpin;
 * every open copy of the conversation reloads the list on the realtime "PinnedMessagesChanged" event.
 * `available` turns false when the server does not offer pins yet (older database).
 */
export function usePinnedMessages(connection: HubConnection | null, groupId: number | null | undefined) {
  const [state, setState] = React.useState<{ groupId: number | null; pins: PinnedMessage[]; available: boolean }>({
    groupId: null,
    pins: [],
    available: true,
  });
  const request = React.useRef(0);

  const load = React.useCallback(async (id: number) => {
    const current = ++request.current;
    try {
      const response = await authFetch(pinnedUrl(id));
      if (current !== request.current) return;
      if (response.status === 501) {
        setState({ groupId: id, pins: [], available: false });
        return;
      }
      if (!response.ok) return; // keep what is shown; the next change or visit retries
      const data = await response.json().catch(() => []);
      if (current !== request.current) return;
      const pins = Array.isArray(data)
        ? data.map(readPin).filter((pin): pin is PinnedMessage => pin !== null && pin.groupId === id)
        : [];
      setState({ groupId: id, pins, available: true });
    } catch {
      /* network: keep the current list */
    }
  }, []);

  React.useEffect(() => {
    if (!groupId) {
      request.current++;
      setState(previous => ({ ...previous, groupId: null, pins: [] }));
      return;
    }
    setState(previous => (previous.groupId === groupId ? previous : { ...previous, groupId, pins: [] }));
    void load(groupId);
  }, [groupId, load]);

  React.useEffect(() => {
    if (!connection || !groupId) return;
    const handler = (raw: unknown) => {
      const changed = Number((raw as { groupId?: unknown } | null)?.groupId);
      if (changed === groupId) void load(groupId);
    };
    connection.on('PinnedMessagesChanged', handler);
    return () => connection.off('PinnedMessagesChanged', handler);
  }, [connection, groupId, load]);

  const setPinned = React.useCallback(
    async (messageId: string, pinned: boolean): Promise<PinFailure | null> => {
      try {
        const response = await authFetch(pinUrl(messageId), { method: pinned ? 'POST' : 'DELETE' });
        if (response.status === 501) return 'unavailable';
        if (response.status === 409 && pinned) return 'limit';
        if (!response.ok) return 'failed';
        if (groupId) await load(groupId);
        return null;
      } catch {
        return 'failed';
      }
    },
    [groupId, load],
  );

  const pins = React.useMemo(() => (state.groupId === groupId ? state.pins : []), [groupId, state.groupId, state.pins]);
  const pinnedIds = React.useMemo(() => new Set(pins.map(pin => pin.messageId)), [pins]);
  return { pins, pinnedIds, available: state.available, setPinned };
}

/** Mutes or unmutes a conversation for the current user. Returns the confirmed state, or null on failure. */
export async function setConversationMuted(conversationId: number, muted: boolean): Promise<boolean | null> {
  try {
    const response = await authFetch(`${API_URLS.baseurl}/api/chat/conversations/${conversationId}/mute`, {
      method: muted ? 'POST' : 'DELETE',
    });
    if (!response.ok) return null;
    const data = (await response.json().catch(() => null)) as { isMuted?: unknown } | null;
    return typeof data?.isMuted === 'boolean' ? data.isMuted : muted;
  } catch {
    return null;
  }
}
