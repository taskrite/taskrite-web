import { recordNavigationLifecycle } from '../diagnostics/navigationDiagnostics';

export type AuthSyncEventType =
  'ACCESS_TOKEN_UPDATED' | 'SESSION_REQUEST' | 'LOGOUT_EXPLICIT' | 'SESSION_EXPIRED' | 'USER_UPDATED';

export interface AuthSyncEvent {
  type: AuthSyncEventType;
  sourceTabId: string;
  sessionVersion: number;
  timestamp: number;
  reason?: string;
  expiresAt?: number;
  accessToken?: string;
  user?: {
    name?: string;
    email?: string;
  };
}

const AUTH_SYNC_CHANNEL = 'taskrite-auth';
const AUTH_SYNC_STORAGE_KEY = 'taskrite.auth.event';
const AUTH_TAB_ID_STORAGE_KEY = 'taskrite.auth.tabId';
const AUTH_SESSION_VERSION_KEY = 'taskrite.auth.sessionVersion';

let channel: BroadcastChannel | null = null;
let documentTabId: string | null = null;

function createId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getAuthTabId(): string {
  if (typeof window === 'undefined') return 'server';

  // window.open/duplicate can clone sessionStorage. A document needs its own sender identity
  // or it treats the original tab's logout/token messages as its own and ignores them.
  if (documentTabId) return documentTabId;

  const next = createId();
  documentTabId = next;
  window.sessionStorage.setItem(AUTH_TAB_ID_STORAGE_KEY, next);
  return next;
}

function getCurrentSessionVersion(): number {
  if (typeof window === 'undefined') return 0;
  const value = Number(window.localStorage.getItem(AUTH_SESSION_VERSION_KEY) || '0');
  return Number.isFinite(value) ? value : 0;
}

export function nextSessionVersion(): number {
  const next = getCurrentSessionVersion() + 1;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(AUTH_SESSION_VERSION_KEY, String(next));
  }
  return next;
}

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') {
    return null;
  }

  if (!channel) {
    channel = new BroadcastChannel(AUTH_SYNC_CHANNEL);
  }

  return channel;
}

function logAuthDebug(_label: string, event: AuthSyncEvent): void {
  if (!import.meta.env.DEV) return;
  recordNavigationLifecycle('auth-cross-tab-event', {
    channel: AUTH_SYNC_CHANNEL,
    type: event.type,
    sourceTabId: event.sourceTabId,
    currentTabId: getAuthTabId(),
    sessionVersion: event.sessionVersion,
    reason: event.reason,
    expiresAt: event.expiresAt,
  });
}

export function publishAuthSyncEvent(
  type: AuthSyncEventType,
  payload: Omit<Partial<AuthSyncEvent>, 'type' | 'sourceTabId' | 'timestamp'> = {},
): AuthSyncEvent {
  const event: AuthSyncEvent = {
    type,
    sourceTabId: getAuthTabId(),
    sessionVersion: payload.sessionVersion ?? getCurrentSessionVersion(),
    timestamp: Date.now(),
    reason: payload.reason,
    expiresAt: payload.expiresAt,
    accessToken: payload.accessToken,
    user: payload.user,
  };

  logAuthDebug('[AUTH_TAB]', event);
  getChannel()?.postMessage(event);

  if (typeof window !== 'undefined') {
    try {
      const storageSafeEvent = { ...event, accessToken: undefined };
      window.localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify(storageSafeEvent));
      window.localStorage.removeItem(AUTH_SYNC_STORAGE_KEY);
    } catch {
      // Cross-tab sync is best effort; auth can still be restored through the backend.
    }
  }

  return event;
}

export function subscribeToAuthSyncEvents(listener: (event: AuthSyncEvent) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const ownTabId = getAuthTabId();
  const handleEvent = (event: AuthSyncEvent) => {
    if (!event || event.sourceTabId === ownTabId) return;
    listener(event);
  };

  const broadcastChannel = getChannel();
  const handleBroadcast = (message: MessageEvent<AuthSyncEvent>) => handleEvent(message.data);
  broadcastChannel?.addEventListener('message', handleBroadcast);

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== AUTH_SYNC_STORAGE_KEY || !event.newValue) return;
    try {
      handleEvent(JSON.parse(event.newValue) as AuthSyncEvent);
    } catch {
      // Ignore malformed sync payloads.
    }
  };

  window.addEventListener('storage', handleStorage);

  return () => {
    broadcastChannel?.removeEventListener('message', handleBroadcast);
    window.removeEventListener('storage', handleStorage);
  };
}

function waitForAuthSyncEvent(
  predicate: (event: AuthSyncEvent) => boolean,
  timeoutMs: number,
): Promise<AuthSyncEvent | null> {
  return new Promise(resolve => {
    const timeout = window.setTimeout(() => {
      unsubscribe();
      resolve(null);
    }, timeoutMs);

    const unsubscribe = subscribeToAuthSyncEvents(event => {
      if (!predicate(event)) return;
      window.clearTimeout(timeout);
      unsubscribe();
      resolve(event);
    });
  });
}

export function requestAccessTokenFromOpenTab(timeoutMs = 750): Promise<string | null> {
  const waitForToken = waitForAuthSyncEvent(
    event => event.type === 'ACCESS_TOKEN_UPDATED' && Boolean(event.accessToken),
    timeoutMs,
  );

  publishAuthSyncEvent('SESSION_REQUEST', {
    sessionVersion: getCurrentSessionVersion(),
    reason: 'restore-session',
  });

  return waitForToken.then(event => event?.accessToken ?? null);
}
