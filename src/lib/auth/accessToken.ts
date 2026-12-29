import API_URLS from '@/config/apiConfig';
import { resetWorkspaceBootstrap } from '../api/workspaceBootstrap';
import { recordNavigationLifecycle } from '../diagnostics/navigationDiagnostics';
import { nextSessionVersion, publishAuthSyncEvent, subscribeToAuthSyncEvents } from './authSync';
import { readJwtExpiry, readJwtSubject } from './jwt';
import { resetSessionScope } from './sessionScope';

// Access tokens live in memory only, so an XSS payload cannot read them from Web Storage.
// After a reload the session is restored from an open tab or the HttpOnly refresh cookie.

export const TOKEN_STORAGE_KEY = 'auth_tokens';
/** Session data that earlier releases kept in Web Storage. */
const LEGACY_SESSION_KEYS = [TOKEN_STORAGE_KEY, 'auth_profile', 'user_session'];

/** Name and email of the signed-in person; the access token does not carry them. */
export type SessionProfile = { name?: string; email?: string };

type RefreshFailure = 'terminal' | 'transient';

/** 400 is the API's answer when the browser holds no refresh cookie: there is no session to renew. */
const SESSION_OVER_STATUSES = [400, 401, 403];

let currentToken: string | null = null;
let currentTokenExpiresAt: number | null = null;
let tokenSubject: string | null = null;
let sessionProfile: SessionProfile = {};
let tokenMutationVersion = 0;
let syncSubscriptionStarted = false;
let refreshPromise: Promise<string | null> | null = null;
let lastRefreshFailure: RefreshFailure | null = null;

export function getAccessTokenExpiry(accessToken?: string | null): number | null {
  return accessToken ? readJwtExpiry(accessToken) : null;
}

export function isAccessTokenExpired(token: string): boolean {
  const expiresAt = readJwtExpiry(token);
  return !expiresAt || expiresAt <= Date.now();
}

function forgetToken(): void {
  currentToken = null;
  currentTokenExpiresAt = null;
}

function removeLegacySessionData(): void {
  if (typeof window === 'undefined') return;
  for (const key of LEGACY_SESSION_KEYS) {
    window.sessionStorage.removeItem(key);
    window.localStorage.removeItem(key);
  }
}

function startSyncSubscription(): void {
  if (syncSubscriptionStarted || typeof window === 'undefined') return;
  syncSubscriptionStarted = true;

  subscribeToAuthSyncEvents(event => {
    if (event.type === 'ACCESS_TOKEN_UPDATED' && event.accessToken) {
      saveAccessToken(event.accessToken, { broadcast: false, profile: event.user });
    }

    if (event.type === 'LOGOUT_EXPLICIT' || event.type === 'SESSION_EXPIRED') {
      clearTokenData();
    }
  });

  window.addEventListener('storage', event => {
    if (event.key === TOKEN_STORAGE_KEY && event.newValue === null) forgetToken();
  });
}

/** The token in memory, or null. Starts listening to the other tabs on first use and drops an expired token. */
export function getAccessToken(): string | null {
  startSyncSubscription();
  if (currentToken && currentTokenExpiresAt && currentTokenExpiresAt > Date.now()) return currentToken;
  forgetToken();
  return null;
}

/** The token in memory, or null, without any side effect. */
export function getStoredAccessToken(): string | null {
  return currentToken && !isAccessTokenExpired(currentToken) ? currentToken : null;
}

export function getTokenData(): { accessToken: string } | null {
  const accessToken = getAccessToken();
  return accessToken ? { accessToken } : null;
}

/** The signed-in user's id from the current access token, or null. */
export function getTokenSubject(): string | null {
  return tokenSubject;
}

export function getSessionProfile(): SessionProfile {
  return sessionProfile;
}

/** Keeps the token; a profile replaces only the fields it has, so a token that comes without one loses nothing. */
export function saveAccessToken(
  accessToken: string,
  options: { broadcast?: boolean; profile?: SessionProfile } = {},
): void {
  const subject = readJwtSubject(accessToken);
  if (subject !== null && subject !== tokenSubject) {
    resetSessionScope();
    resetWorkspaceBootstrap();
    tokenSubject = subject;
    sessionProfile = {};
  }
  sessionProfile = {
    name: options.profile?.name ?? sessionProfile.name,
    email: options.profile?.email ?? sessionProfile.email,
  };
  tokenMutationVersion += 1;
  currentToken = accessToken;
  currentTokenExpiresAt = readJwtExpiry(accessToken);
  removeLegacySessionData();

  if (options.broadcast !== false) {
    publishAuthSyncEvent('ACCESS_TOKEN_UPDATED', {
      accessToken,
      expiresAt: currentTokenExpiresAt ?? undefined,
      user: sessionProfile,
      sessionVersion: nextSessionVersion(),
    });
  }
}

export function saveTokenData(tokenData: { accessToken: string }): void {
  saveAccessToken(tokenData.accessToken);
}

export function clearTokenData(): void {
  tokenMutationVersion += 1;
  tokenSubject = null;
  sessionProfile = {};
  resetWorkspaceBootstrap();
  resetSessionScope();
  forgetToken();
  removeLegacySessionData();
}

/** Ends the session in this tab and tells the other tabs. */
export function expireSession(reason: string): void {
  clearTokenData();
  publishAuthSyncEvent('SESSION_EXPIRED', { sessionVersion: nextSessionVersion(), reason });
}

export function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  const version = tokenMutationVersion;
  const requestedToken = getAccessToken();
  const perform = async () => {
    if (version !== tokenMutationVersion) return getAccessToken();
    const latest = getAccessToken();
    if (latest && latest !== requestedToken && !isAccessTokenExpired(latest)) return latest;
    return performTokenRefresh(version);
  };
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  const request = (async () => (locks ? await locks.request('taskrite-auth-refresh', perform) : await perform()))();
  const shared: Promise<string | null> = request.finally(() => {
    if (refreshPromise === shared) refreshPromise = null;
  });
  refreshPromise = shared;
  return shared;
}

async function performTokenRefresh(version: number): Promise<string | null> {
  lastRefreshFailure = null;
  try {
    recordNavigationLifecycle('auth-refresh-start', {
      tokenExpiry: getAccessTokenExpiry(getStoredAccessToken()),
    });
    const response = await fetch(API_URLS.authRefreshToken, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    if (!response.ok) {
      lastRefreshFailure = SESSION_OVER_STATUSES.includes(response.status) ? 'terminal' : 'transient';
      recordNavigationLifecycle('auth-refresh-failed', { status: response.status });
      return null;
    }

    const data = (await response.json()) as { accessToken?: string } & SessionProfile;
    if (!data.accessToken) {
      lastRefreshFailure = 'transient';
      recordNavigationLifecycle('auth-refresh-missing-token');
      return null;
    }

    // A late response must not resurrect a logged-out session or overwrite a new login.
    if (version !== tokenMutationVersion) return null;
    saveAccessToken(data.accessToken, { profile: { name: data.name, email: data.email } });
    recordNavigationLifecycle('auth-refresh-success', {
      tokenExpiry: getAccessTokenExpiry(data.accessToken),
    });
    return data.accessToken;
  } catch (error) {
    lastRefreshFailure = 'transient';
    recordNavigationLifecycle('auth-refresh-error', {
      message: error instanceof Error ? error.message : 'unknown',
    });
    return null;
  }
}

/** Why the last refresh gave no token: 'terminal' means the server rejected the session. */
export function getLastRefreshFailureReason(): RefreshFailure | null {
  return lastRefreshFailure;
}
