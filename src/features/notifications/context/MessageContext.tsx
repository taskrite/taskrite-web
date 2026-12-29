import React, { createContext, useContext, useState, useEffect, ReactNode, useRef, useCallback, useMemo } from 'react';
import API_URLS from '@/config/apiConfig';
import { useAuth } from '@/context/AuthContext';
import { useChatHub } from '@/context/ChatHubContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { authFetch } from '@/lib/api/apiClient';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';
import type { Message, NotificationPayload } from '../types';
import { announceNotification } from '../utils/announceNotification';
import {
  applyMutation,
  normalizeMessage,
  normalizeMessages,
  unreadCountAfter,
  type MessageMutation,
} from '../utils/messageList';

export type { Message, MessageCategory, NotificationPayload } from '../types';

interface MessageContextType {
  messages: Message[];
  unreadCount: number;
  loadState: 'idle' | 'loading' | 'ready' | 'error';
  mutationError: boolean;
  pendingIds: number[];
  markAsRead: (id: number) => Promise<boolean>;
  markAllAsRead: () => Promise<boolean>;
  deleteMessage: (id: number) => Promise<boolean>;
  getUnreadMessages: () => Message[];
  fetchMessages: () => Promise<void>;
}
const MessageContext = createContext<MessageContextType | undefined>(undefined);
export const useMessage = () => {
  const context = useContext(MessageContext);
  if (!context) throw new Error('useMessage must be used within MessageProvider');
  return context;
};
/** Channel name and message type that keep the browser tabs of one user in step. */
const SYNC = 'taskrite:notification-sync';
/** Stands for "mark all as read" among the pending ids; real ids are positive. */
const ALL_MESSAGES = -1;
const MAX_LISTED = 200;
const MAX_SEEN_IDS = 2000;
const OFFLINE_POLL_MS = 30_000;

export const MessageProvider = ({ children }: { children: ReactNode }) => {
  const { locale } = useI18n();
  const { user } = useAuth();
  const userId = user?.userId;
  const { connection, isConnected } = useChatHub();
  const { addNotification } = useNotification();
  const [messages, setMessages] = useState<Message[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadState, setLoadState] = useState<MessageContextType['loadState']>('idle');
  const [mutationError, setMutationError] = useState(false);
  const [pendingIds, setPendingIds] = useState<number[]>([]);
  const generation = useRef(0);
  const seen = useRef(new Set<number>());
  const pending = useRef(new Set<number>());
  const revision = useRef(0);
  const channel = useRef<BroadcastChannel | null>(null);
  const supportSync = useRef<{ owner: number | undefined; dirty: boolean } | null>(null);
  const latest = useRef({ messages, userId });
  latest.current = { messages, userId };
  const fetchMessages = useCallback(
    async function fetchMessages(): Promise<void> {
      if (!userId) return;
      const request = ++generation.current;
      const started = revision.current;
      setLoadState('loading');
      try {
        const [r, count] = await Promise.all([
          authFetch(API_URLS.messages(userId)),
          authFetch(API_URLS.messagesUnreadCount(userId)),
        ]);
        if (!r.ok || !count.ok) throw new Error('Notifications unavailable');
        const [body, total] = await Promise.all([r.json(), count.json()]);
        if (!Array.isArray(body)) throw new Error('Invalid notifications');
        if (request !== generation.current) return;
        const unique = normalizeMessages(body);
        unique.forEach(m => seen.current.add(m.id));
        // A response begun before a mutation/event must not overwrite its successful local result.
        if (started !== revision.current) {
          void fetchMessages();
          return;
        }
        setMessages(unique);
        setUnreadCount(Math.max(0, Number(total.count) || 0));
        setLoadState('ready');
      } catch {
        if (request === generation.current) setLoadState('error');
      }
    },
    [userId],
  );
  const broadcast = useCallback(() => channel.current?.postMessage({ type: SYNC, userId }), [userId]);
  const invalidateSupport = useCallback(() => {
    generation.current++;
    revision.current++;
    setMessages([]);
    setUnreadCount(0);
    if (supportSync.current && supportSync.current.owner === userId) {
      supportSync.current.dirty = true;
      return;
    }
    const job = { owner: userId, dirty: true };
    supportSync.current = job;
    void (async () => {
      await Promise.resolve();
      try {
        do {
          job.dirty = false;
          if (latest.current.userId !== job.owner) return;
          await fetchMessages();
        } while (job.dirty && latest.current.userId === job.owner);
      } finally {
        if (supportSync.current === job) supportSync.current = null;
      }
    })();
  }, [fetchMessages, userId]);
  useEffect(() => {
    if (!userId) return;
    const changed = () => {
      invalidateSupport();
      broadcast();
    };
    connection?.on('SupportNotificationsChanged', changed);
    connection?.on('SupportTicketChanged', changed);
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, changed);
    return () => {
      connection?.off('SupportNotificationsChanged', changed);
      connection?.off('SupportTicketChanged', changed);
      window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, changed);
    };
  }, [connection, userId, invalidateSupport, broadcast]);
  useEffect(() => {
    seen.current.clear();
    pending.current.clear();
    setMessages([]);
    setUnreadCount(0);
    setMutationError(false);
    setPendingIds([]);
    void fetchMessages();
    return () => {
      // eslint-disable-next-line react-hooks/exhaustive-deps -- request counter / live collection, not a DOM ref: cleanup must act on the current value
      generation.current++;
    };
  }, [fetchMessages]);
  useEffect(() => {
    if (!userId) return;
    if (typeof BroadcastChannel !== 'undefined') {
      const sync = new BroadcastChannel(SYNC);
      channel.current = sync;
      sync.onmessage = e => {
        if (e.data?.type === SYNC && e.data.userId === userId) invalidateSupport();
      };
    }
    const focus = () => void fetchMessages();
    window.addEventListener('focus', focus);
    // Reconcile persisted rows, not just a badge, after a missed realtime delivery.
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible' && !isConnected) void fetchMessages();
    }, OFFLINE_POLL_MS);
    return () => {
      window.removeEventListener('focus', focus);
      clearInterval(interval);
      channel.current?.close();
      channel.current = null;
    };
  }, [userId, isConnected, fetchMessages, invalidateSupport]);
  const reconnect = useRef(false);
  useEffect(() => {
    if (isConnected && !reconnect.current) {
      reconnect.current = true;
      void fetchMessages();
    }
    if (!isConnected) reconnect.current = false;
  }, [isConnected, fetchMessages]);
  useEffect(() => {
    if (!connection || !userId) return;
    const receive = (notif: NotificationPayload) => {
      const id = Number(notif.id);
      if (id > 0) {
        if (seen.current.has(id)) return;
        seen.current.add(id);
        if (seen.current.size > MAX_SEEN_IDS) seen.current.delete(seen.current.values().next().value!);
        revision.current++;
        setMessages(prev =>
          [
            normalizeMessage({ ...notif, isRead: false, timestamp: notif.timestamp ?? new Date().toISOString() }),
            ...prev,
          ].slice(0, MAX_LISTED),
        );
        setUnreadCount(n => n + 1);
      }
      announceNotification(notif, locale, addNotification);
    };
    connection.on('ReceiveNotification', receive);
    return () => connection.off('ReceiveNotification', receive);
  }, [connection, userId, addNotification, locale]);
  /** Resolves to true once stored. Only one change per message runs at a time, and "read all" runs alone. */
  const mutate = useCallback(
    async (mutation: MessageMutation, url: string) => {
      const id = mutation.type === 'read-all' ? ALL_MESSAGES : mutation.id;
      const blocked =
        pending.current.has(id) ||
        pending.current.has(ALL_MESSAGES) ||
        (id === ALL_MESSAGES && pending.current.size > 0);
      if (blocked) return false;
      pending.current.add(id);
      setPendingIds([...pending.current]);
      setMutationError(false);
      const owner = latest.current.userId;
      const started = revision.current;
      try {
        const r = await authFetch(url, { method: mutation.type === 'delete' ? 'DELETE' : 'PUT' });
        if (!r.ok) throw new Error('Notification update failed');
        if (owner !== latest.current.userId) return false;
        if (started !== revision.current) {
          // A newly delivered event may be newer than a bulk-read operation on the
          // server. Reconcile instead of marking that new event read locally.
          revision.current++;
          await fetchMessages();
          broadcast();
          return true;
        }
        revision.current++;
        const listed = latest.current.messages;
        setMessages(previous => applyMutation(previous, mutation));
        setUnreadCount(count => unreadCountAfter(count, listed, mutation));
        broadcast();
        return true;
      } catch {
        if (owner === latest.current.userId) setMutationError(true);
        return false;
      } finally {
        pending.current.delete(id);
        setPendingIds([...pending.current]);
      }
    },
    [broadcast, fetchMessages],
  );
  const markAsRead = useCallback((id: number) => mutate({ type: 'read', id }, API_URLS.messageMarkRead(id)), [mutate]);
  const markAllAsRead = useCallback(
    () => (userId ? mutate({ type: 'read-all' }, API_URLS.messageMarkAllRead(userId)) : Promise.resolve(false)),
    [mutate, userId],
  );
  const deleteMessage = useCallback(
    (id: number) => mutate({ type: 'delete', id }, API_URLS.messageDelete(id)),
    [mutate],
  );
  const getUnreadMessages = useCallback(() => messages.filter(m => !m.read), [messages]);
  const value = useMemo(
    () => ({
      messages,
      unreadCount,
      loadState,
      mutationError,
      pendingIds,
      markAsRead,
      markAllAsRead,
      deleteMessage,
      getUnreadMessages,
      fetchMessages,
    }),
    [
      messages,
      unreadCount,
      loadState,
      mutationError,
      pendingIds,
      markAsRead,
      markAllAsRead,
      deleteMessage,
      getUnreadMessages,
      fetchMessages,
    ],
  );
  return <MessageContext.Provider value={value}>{children}</MessageContext.Provider>;
};
