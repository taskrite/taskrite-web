import React, { useEffect, createContext, useContext } from 'react';
import { HubConnectionBuilder, HubConnection, LogLevel } from '@microsoft/signalr';
import { getAccessToken } from '../lib/api/apiClient';
import API_URLS from '../config/apiConfig';
import { useAuth } from './AuthContext';
import { notifyWorkspaceAuthorizationChanged } from '../lib/auth/workspaceAuthorizationEvents';

interface ChatHubContextType {
  connection: HubConnection | null;
  isConnected: boolean;
}

const ChatHubContext = createContext<ChatHubContextType | undefined>(undefined);
type Listener = (connected: boolean) => void;
type HubSession = {
  userId: number;
  connection: HubConnection;
  listeners: Set<Listener>;
  startPromise: Promise<void> | null;
  retryTimer: ReturnType<typeof setTimeout> | null;
  attempts: number;
  hadConnected: boolean;
  disposed: boolean;
};
let sharedSession: HubSession | null = null;

function active(session: HubSession) {
  return sharedSession === session && !session.disposed && session.listeners.size > 0;
}

function publish(session: HubSession, connected: boolean) {
  if (active(session)) session.listeners.forEach(listener => listener(connected));
}

function cancelRetry(session: HubSession) {
  if (session.retryTimer !== null) clearTimeout(session.retryTimer);
  session.retryTimer = null;
}

function dispose(session: HubSession) {
  if (session.disposed) return;
  session.disposed = true;
  cancelRetry(session);
  if (sharedSession === session) sharedSession = null;
  void session.connection.stop().catch(() => {});
}

function scheduleRetry(session: HubSession) {
  if (!active(session) || session.retryTimer !== null) return;
  const delay = Math.min(5000, 1000 * 2 ** Math.min(session.attempts++, 3));
  session.retryTimer = setTimeout(() => {
    session.retryTimer = null;
    start(session);
  }, delay);
}

function start(session: HubSession) {
  if (!active(session) || session.startPromise || session.retryTimer !== null) return;
  // SignalR owns Connecting/Reconnecting until terminal close.
  if (session.connection.state !== 'Disconnected') return;
  const attempt: Promise<void> = Promise.resolve()
    .then(async () => {
      if (!active(session)) return;
      await session.connection.start();
      if (!active(session)) {
        // A late start must not resurrect a logged-out or unmounted session.
        await session.connection.stop().catch(() => {});
        return;
      }
      if (session.connection.state !== 'Connected') return;
      const recovered = session.hadConnected;
      session.hadConnected = true;
      session.attempts = 0;
      // Keep identity: consumers rejoin and REST-resync on false -> true.
      publish(session, true);
      if (recovered) notifyWorkspaceAuthorizationChanged();
    })
    .catch(() => publish(session, false))
    .finally(() => {
      if (session.startPromise === attempt) session.startPromise = null;
      if (active(session) && session.connection.state === 'Disconnected') scheduleRetry(session);
    });
  session.startPromise = attempt;
}

function createSession(userId: number): HubSession {
  const connection = new HubConnectionBuilder()
    .withUrl(`${API_URLS.baseurl}/generalHub`, { accessTokenFactory: () => getAccessToken() || '' })
    .configureLogging(LogLevel.Information)
    .withAutomaticReconnect([0, 1000, 5000, 10000])
    .build();
  const session: HubSession = {
    userId,
    connection,
    listeners: new Set(),
    startPromise: null,
    retryTimer: null,
    attempts: 0,
    hadConnected: false,
    disposed: false,
  };
  connection.onreconnecting(() => {
    cancelRetry(session);
    publish(session, false);
  });
  connection.onreconnected(() => {
    if (!active(session)) return;
    cancelRetry(session);
    session.attempts = 0;
    session.hadConnected = true;
    publish(session, true);
    notifyWorkspaceAuthorizationChanged();
  });
  connection.onclose(() => {
    publish(session, false);
    scheduleRetry(session);
  });
  connection.on('DashboardAccessChanged', (event: { productId?: number; ProductId?: number }) => {
    const productId = Number(event?.productId ?? event?.ProductId);
    if (active(session) && Number.isSafeInteger(productId) && productId > 0)
      notifyWorkspaceAuthorizationChanged(productId);
  });
  return session;
}

export const ChatHubProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.userId;
  const [snapshot, setSnapshot] = React.useState<{ session: HubSession; connected: boolean } | null>(null);

  useEffect(() => {
    if (!userId) {
      if (sharedSession) dispose(sharedSession);
      setSnapshot(null);
      return;
    }
    if (sharedSession && sharedSession.userId !== userId) dispose(sharedSession);
    const session = sharedSession ?? (sharedSession = createSession(userId));
    const listener: Listener = connected => setSnapshot({ session, connected });
    session.listeners.add(listener);
    listener(session.connection.state === 'Connected');
    start(session);
    return () => {
      session.listeners.delete(listener);
      if (session.listeners.size === 0) dispose(session);
    };
  }, [userId]);

  const visible = snapshot?.session.userId === userId && !snapshot?.session.disposed ? snapshot : null;
  const connection = visible?.session.connection ?? null;
  const isConnected = visible?.connected ?? false;
  const value = React.useMemo(() => ({ connection, isConnected }), [connection, isConnected]);
  return <ChatHubContext.Provider value={value}>{children}</ChatHubContext.Provider>;
};

export const useChatHub = () => {
  const context = useContext(ChatHubContext);
  if (!context) throw new Error('useChatHub must be used within ChatHubProvider');
  return context;
};
