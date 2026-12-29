import React from 'react';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { useAuth } from '@/context/AuthContext';
import { useProduct } from '@/context/ProductContext';
import { useChatHub } from '@/context/ChatHubContext';

type ChatActivity = {
  conversationListVersion: number;
  unreadCount: number;
  joinedGroupIds: number[];
  refreshChatActivity: () => void;
};

const ChatActivityContext = React.createContext<ChatActivity | undefined>(undefined);

// JoinGroups takes at most this many ids per call (GeneralHub.MaxJoinGroupsBatch).
const JOIN_BATCH_SIZE = 200;
// Message ids already counted, so a redelivered ReceiveMessage is not counted twice.
const SEEN_MESSAGE_LIMIT = 500;

type ChatHubConnection = NonNullable<ReturnType<typeof useChatHub>['connection']>;

/** Joins the groups in batches; a batch the server refuses (an older API) is joined one by one. */
async function joinGroups(connection: ChatHubConnection, ids: number[], isCancelled: () => boolean): Promise<number[]> {
  const joined: number[] = [];
  for (let start = 0; start < ids.length; start += JOIN_BATCH_SIZE) {
    if (isCancelled()) break;
    const batch = ids.slice(start, start + JOIN_BATCH_SIZE);
    try {
      const result: unknown = await connection.invoke('JoinGroups', batch);
      if (!Array.isArray(result)) throw new Error('JoinGroups: unexpected result');
      const requested = new Set(batch);
      result.forEach(id => {
        if (requested.has(Number(id))) joined.push(Number(id));
      });
      continue;
    } catch {
      // Fall through to one call per group.
    }
    for (const id of batch) {
      if (isCancelled()) break;
      try {
        await connection.invoke('JoinGroup', id);
        joined.push(id);
      } catch {
        // Retry failed memberships on the next refresh.
      }
    }
  }
  return joined;
}

export const ChatActivityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const { currentProductId } = useProduct();
  const { connection, isConnected } = useChatHub();
  const [activity, setActivity] = React.useState({ unreadCount: 0, joinedGroupIds: [] as number[] });
  const [conversationListVersion, setConversationListVersion] = React.useState(0);
  const refreshRef = React.useRef<() => void>(() => {});
  const refreshChatActivity = React.useCallback(() => refreshRef.current(), []);
  const currentUserId = user?.userId;
  const usernameRef = React.useRef(user?.username ?? '');
  usernameRef.current = user?.username ?? '';

  React.useEffect(() => {
    setActivity({ unreadCount: 0, joinedGroupIds: [] });
    if (!currentUserId || !currentProductId || !connection || !isConnected) return;

    let cancelled = false;
    let running = false;
    let refreshPending = false;
    const joined = new Set<number>();
    // The last confirmed list: each conversation's unread count and whether it is muted. A new
    // message is added to it locally instead of re-reading the whole list from the server.
    let groupState: Map<number, { unread: number; muted: boolean }> | null = null;
    const seenMessageIds = new Set<string>();
    const publish = () => {
      if (!groupState) return;
      let unreadCount = 0;
      groupState.forEach(group => {
        if (!group.muted) unreadCount += group.unread;
      }); // muted: no badge
      const joinedGroupIds = Array.from(joined).sort((a, b) => a - b);
      setActivity(previous => ({
        unreadCount,
        joinedGroupIds:
          previous.joinedGroupIds.join(',') === joinedGroupIds.join(',') ? previous.joinedGroupIds : joinedGroupIds,
      }));
    };
    const refresh = async () => {
      if (cancelled) return;
      if (running) {
        refreshPending = true;
        return;
      }
      running = true;
      try {
        do {
          refreshPending = false;
          const response = await authFetch(API_URLS.chatGroups(currentProductId));
          if (!response.ok) throw new Error(`Chat activity: HTTP ${response.status}`);
          const data = await response.json();
          if (cancelled || !Array.isArray(data)) return;
          const groups = data.filter(group => Number.isSafeInteger(Number(group.id)) && Number(group.id) > 0);
          const nextIds = new Set<number>(groups.map(group => Number(group.id)));
          for (const id of Array.from(joined)) {
            if (!nextIds.has(id)) {
              await connection.invoke('LeaveGroup', id);
              joined.delete(id);
            }
          }
          const toJoin = Array.from(nextIds).filter(id => !joined.has(id));
          if (toJoin.length > 0) {
            const added = await joinGroups(connection, toJoin, () => cancelled);
            added.forEach(id => joined.add(id));
            // Cleanup may have run while the server was processing the join.
            if (cancelled) {
              added.forEach(id => {
                void connection.invoke('LeaveGroup', id).catch(() => {});
              });
              return;
            }
          }
          if (cancelled) return;
          groupState = new Map(
            groups.map(group => {
              const count = Number(group.unreadCount);
              return [
                Number(group.id),
                { unread: Number.isFinite(count) ? Math.max(0, count) : 0, muted: group.isMuted === true },
              ];
            }),
          );
          publish();
        } while (refreshPending && !cancelled);
      } catch {
        // Keep the last confirmed count; reconnect, focus and polling retry it.
      } finally {
        running = false;
        if (refreshPending && !cancelled) void refresh();
      }
    };
    const requestRefresh = () => {
      void refresh();
    };
    const onReceiveMessage = (message?: { id?: unknown; groupId?: unknown; userId?: unknown }) => {
      const groupId = Number(message?.groupId);
      const messageId = message?.id == null ? '' : String(message.id);
      const group = groupState?.get(groupId);
      // A message the confirmed list cannot place (unknown conversation, no id, or a list being
      // re-read right now, which may or may not include it) is settled by reading the list again.
      if (!group || !messageId || running) {
        requestRefresh();
        return;
      }
      if (seenMessageIds.has(messageId)) return;
      seenMessageIds.add(messageId);
      if (seenMessageIds.size > SEEN_MESSAGE_LIMIT)
        seenMessageIds.delete(seenMessageIds.values().next().value as string);
      if (Number(message?.userId) === currentUserId) return; // your own messages are never unread
      group.unread += 1;
      publish();
    };
    const onMessagesRead = (_groupId?: unknown, reader?: unknown) => {
      // Another member's read receipt does not change this user's unread count.
      const me = usernameRef.current.toLocaleLowerCase();
      if (typeof reader === 'string' && reader && me && reader.toLocaleLowerCase() !== me) return;
      requestRefresh();
    };
    const onNotification = (notification: { conversationId?: number }) => {
      // In a known conversation ReceiveMessage counts the message; reading the list as well would count it twice.
      const conversationId = Number(notification?.conversationId);
      if (conversationId && !groupState?.has(conversationId)) requestRefresh();
    };
    const onConversationListChanged = (event: { productId?: number }) => {
      if (event?.productId === currentProductId) {
        setConversationListVersion(version => version + 1);
        requestRefresh();
      }
    };
    connection.on('ReceiveMessage', onReceiveMessage);
    connection.on('MessagesRead', onMessagesRead);
    connection.on('ReceiveNotification', onNotification);
    connection.on('ConversationListChanged', onConversationListChanged);
    // The interval only reconciles events SignalR may have missed. A hidden tab skips it and
    // catches up the moment it becomes visible again, instead of re-reading the list every 30s.
    const onVisibility = () => {
      if (document.visibilityState === 'visible') requestRefresh();
    };
    const pollWhenVisible = () => {
      if (document.visibilityState !== 'hidden') requestRefresh();
    };
    window.addEventListener('focus', requestRefresh);
    document.addEventListener('visibilitychange', onVisibility);
    refreshRef.current = requestRefresh;
    const interval = window.setInterval(pollWhenVisible, 30000);
    requestRefresh();
    return () => {
      cancelled = true;
      refreshRef.current = () => {};
      window.clearInterval(interval);
      window.removeEventListener('focus', requestRefresh);
      document.removeEventListener('visibilitychange', onVisibility);
      connection.off('ReceiveMessage', onReceiveMessage);
      connection.off('MessagesRead', onMessagesRead);
      connection.off('ReceiveNotification', onNotification);
      connection.off('ConversationListChanged', onConversationListChanged);
      joined.forEach(id => {
        void connection.invoke('LeaveGroup', id).catch(() => {});
      });
    };
  }, [currentUserId, currentProductId, connection, isConnected]);

  const value = React.useMemo(
    () => ({ ...activity, conversationListVersion, refreshChatActivity }),
    [activity, conversationListVersion, refreshChatActivity],
  );
  return <ChatActivityContext.Provider value={value}>{children}</ChatActivityContext.Provider>;
};

export function useChatActivity() {
  const context = React.useContext(ChatActivityContext);
  if (!context) throw new Error('useChatActivity must be used within ChatActivityProvider');
  return context;
}
