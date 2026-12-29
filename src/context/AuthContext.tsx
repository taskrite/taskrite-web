import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import API_URLS from '../config/apiConfig';
import {
  clearTokenData,
  getAccessToken,
  getAccessTokenExpiry,
  getLastRefreshFailureReason,
  getSessionProfile,
  getStoredAccessToken,
  isAccessTokenExpired,
  refreshAccessToken as refreshStoredAccessToken,
  saveAccessToken,
  TOKEN_STORAGE_KEY,
} from '../lib/api/apiClient';
import { publishAuthSyncEvent, requestAccessTokenFromOpenTab, subscribeToAuthSyncEvents } from '../lib/auth/authSync';
import { getAppInstanceId, recordNavigationLifecycle } from '../lib/diagnostics/navigationDiagnostics';
import { bindQueryCacheToUser, resetQueryCache } from '../lib/query/queryClient';
import { buildUserFromToken, isSameUser, type User } from './authUser';

export type { User } from './authUser';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextType {
  user: User | null;
  accessToken: string | null;
  authStatus: AuthStatus;
  isAuthLoading: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  loginWithSession: (data: AuthSessionPayload) => void;
  loginWithTokens: (data: AuthSessionPayload & { refreshToken?: string }) => void;
  logout: () => Promise<void>;
  refreshAccessToken: () => Promise<boolean>;
}

type AuthSessionPayload = {
  accessToken: string;
  name?: string;
  email?: string;
};

type ApplySessionOptions = {
  /** Tell the other tabs about the token; off for a token that came from another tab or was announced already. */
  broadcast?: boolean;
  /** Keep the current user object when nothing changed, so a repeated sync message does not re-render the app. */
  keepEquivalentUser?: boolean;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_REFRESH_SKEW_MS = 5 * 60 * 1000;
const TOKEN_REFRESH_MIN_DELAY_MS = 60 * 1000;
const TOKEN_RETRY_FIRST_DELAY_MS = 5 * 1000;
const TOKEN_RETRY_MAX_DELAY_MS = 60 * 1000;

/** Milliseconds until the next refresh: shortly before the token expires, or soon again after failed attempts. */
function getRefreshDelay(accessToken: string, failedAttempts: number): number {
  if (failedAttempts > 0) {
    return Math.min(TOKEN_RETRY_MAX_DELAY_MS, TOKEN_RETRY_FIRST_DELAY_MS * 2 ** (failedAttempts - 1));
  }
  const expiresAt = getAccessTokenExpiry(accessToken) ?? 0;
  return Math.max(TOKEN_REFRESH_MIN_DELAY_MS, expiresAt - Date.now() - TOKEN_REFRESH_SKEW_MS);
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [failedRefreshes, setFailedRefreshes] = useState(0);
  const appliedToken = useRef<string | null>(null);

  useEffect(() => {
    recordNavigationLifecycle('AuthProvider-mounted', { appInstanceId: getAppInstanceId() });
    return () => recordNavigationLifecycle('AuthProvider-unmounted', { appInstanceId: getAppInstanceId() });
  }, []);

  const showSignedOut = useCallback(() => {
    setAccessToken(null);
    setFailedRefreshes(0);
    resetQueryCache();
    setUser(null);
    setAuthStatus('unauthenticated');
  }, []);

  const dropSession = useCallback(() => {
    appliedToken.current = null;
    clearTokenData();
    showSignedOut();
  }, [showSignedOut]);

  const applySession = useCallback(
    (data: AuthSessionPayload, { broadcast = true, keepEquivalentUser = false }: ApplySessionOptions = {}) => {
      const tokenUser = buildUserFromToken(data.accessToken, {});
      if (!tokenUser) {
        dropSession();
        recordNavigationLifecycle('auth-apply-session-invalid-token');
        return false;
      }

      bindQueryCacheToUser(tokenUser.userId);
      saveAccessToken(data.accessToken, { broadcast, profile: { name: data.name, email: data.email } });
      const nextUser: User = { ...tokenUser, ...getSessionProfile() };
      const keepUser = keepEquivalentUser && appliedToken.current === data.accessToken;
      appliedToken.current = data.accessToken;
      setAccessToken(data.accessToken);
      setFailedRefreshes(0);
      setUser(previous => (keepUser && previous && isSameUser(previous, nextUser) ? previous : nextUser));
      setAuthStatus('authenticated');
      recordNavigationLifecycle('auth-session-applied', {
        tokenExpiry: getAccessTokenExpiry(data.accessToken),
      });
      return true;
    },
    [dropSession],
  );

  const clearSession = useCallback(
    (eventType?: 'LOGOUT_EXPLICIT' | 'SESSION_EXPIRED') => {
      dropSession();
      recordNavigationLifecycle('auth-session-cleared', { eventType });
      if (eventType) publishAuthSyncEvent(eventType);
    },
    [dropSession],
  );

  const restoreSession = useCallback(async () => {
    setAuthStatus('loading');
    const storedToken = getStoredAccessToken();
    if (storedToken && !isAccessTokenExpired(storedToken)) {
      return applySession({ accessToken: storedToken }, { broadcast: false });
    }

    const syncedToken = await requestAccessTokenFromOpenTab();
    if (syncedToken && !isAccessTokenExpired(syncedToken)) {
      return applySession({ accessToken: syncedToken }, { broadcast: false });
    }

    const refreshedToken = await refreshStoredAccessToken();
    if (refreshedToken) return applySession({ accessToken: refreshedToken }, { broadcast: false });

    showSignedOut();
    recordNavigationLifecycle('auth-restore-session-missing-or-expired');
    return false;
  }, [applySession, showSignedOut]);

  const logout = useCallback(async () => {
    try {
      await fetch(API_URLS.authLogout, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({}),
      });
    } catch {
      // Local cleanup must still happen if the network call fails.
    } finally {
      clearSession('LOGOUT_EXPLICIT');
    }
  }, [accessToken, clearSession]);

  const refreshCurrentAccessToken = useCallback(async (): Promise<boolean> => {
    const refreshedToken = await refreshStoredAccessToken();
    if (refreshedToken) {
      return applySession({ accessToken: refreshedToken }, { broadcast: false });
    }

    const token = getAccessToken();
    if (!token && getLastRefreshFailureReason() === 'terminal') {
      clearSession('SESSION_EXPIRED');
      return false;
    }

    recordNavigationLifecycle('auth-refresh-deferred-after-failure', {
      tokenExpiry: getAccessTokenExpiry(token),
    });
    setFailedRefreshes(count => count + 1);
    return Boolean(token);
  }, [applySession, clearSession]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (authStatus !== 'authenticated' || !accessToken) return;

    const delay = getRefreshDelay(accessToken, failedRefreshes);

    recordNavigationLifecycle('auth-refresh-timer-registered', {
      delay,
      tokenExpiry: getAccessTokenExpiry(accessToken),
    });

    const timer = window.setTimeout(() => {
      recordNavigationLifecycle('auth-refresh-timer-fired', {
        tokenExpiry: getAccessTokenExpiry(getAccessToken()),
      });
      void refreshCurrentAccessToken();
    }, delay);

    return () => {
      window.clearTimeout(timer);
      recordNavigationLifecycle('auth-refresh-timer-cleared');
    };
  }, [accessToken, authStatus, failedRefreshes, refreshCurrentAccessToken]);

  useEffect(() => {
    return subscribeToAuthSyncEvents(event => {
      const { sourceTabId, sessionVersion } = event;
      const received = event.accessToken
        ? { accessToken: event.accessToken, name: event.user?.name, email: event.user?.email }
        : null;

      switch (event.type) {
        case 'LOGOUT_EXPLICIT':
        case 'SESSION_EXPIRED':
          recordNavigationLifecycle('auth-cross-tab-session-end', {
            eventType: event.type,
            sourceTabId,
            sessionVersion,
          });
          clearSession();
          return;

        case 'ACCESS_TOKEN_UPDATED':
          if (!received) return;
          recordNavigationLifecycle('auth-cross-tab-token-updated', {
            sourceTabId,
            sessionVersion,
            tokenExpiry: getAccessTokenExpiry(received.accessToken),
          });
          applySession(received, { broadcast: false, keepEquivalentUser: true });
          return;

        case 'USER_UPDATED':
          if (!received) return;
          recordNavigationLifecycle('auth-cross-tab-user-updated', { sourceTabId, sessionVersion });
          applySession(received, { broadcast: false });
          return;

        case 'SESSION_REQUEST': {
          if (!accessToken || isAccessTokenExpired(accessToken)) return;
          const tokenExpiry = getAccessTokenExpiry(accessToken);
          recordNavigationLifecycle('auth-cross-tab-session-request', { sourceTabId, sessionVersion, tokenExpiry });
          publishAuthSyncEvent('ACCESS_TOKEN_UPDATED', {
            accessToken,
            expiresAt: tokenExpiry ?? undefined,
            user: { name: user?.name, email: user?.email },
          });
        }
      }
    });
  }, [accessToken, applySession, clearSession, user?.email, user?.name]);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== TOKEN_STORAGE_KEY) return;

      const token = getAccessToken();
      if (!token || isAccessTokenExpired(token)) {
        recordNavigationLifecycle('auth-storage-token-cleared-or-expired');
        clearSession();
        return;
      }

      recordNavigationLifecycle('auth-storage-token-updated', {
        tokenExpiry: getAccessTokenExpiry(token),
      });
      applySession({ accessToken: token }, { broadcast: false, keepEquivalentUser: true });
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [applySession, clearSession]);

  const login = useCallback(
    async (username: string, password: string): Promise<boolean> => {
      try {
        const res = await fetch(API_URLS.authLogin, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });

        if (!res.ok) return false;
        const data = await res.json();
        return applySession({ accessToken: data.accessToken, name: data.name, email: data.email });
      } catch {
        return false;
      }
    },
    [applySession],
  );

  const loginWithSession = useCallback(
    (data: AuthSessionPayload) => {
      applySession(data);
    },
    [applySession],
  );

  const value = useMemo<AuthContextType>(
    () => ({
      user,
      accessToken,
      authStatus,
      isAuthLoading: authStatus === 'loading',
      login,
      loginWithSession,
      loginWithTokens: loginWithSession,
      logout,
      refreshAccessToken: refreshCurrentAccessToken,
    }),
    [accessToken, authStatus, login, loginWithSession, logout, refreshCurrentAccessToken, user],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};
