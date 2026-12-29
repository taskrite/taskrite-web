import API_URLS from '@/config/apiConfig';
import {
  expireSession,
  getAccessToken,
  getLastRefreshFailureReason,
  isAccessTokenExpired,
  refreshAccessToken,
} from '../auth/accessToken';
import { getApiAccountScope } from '../auth/accountScope';
import { getSessionScopeVersion } from '../auth/sessionScope';
import { recordNavigationLifecycle } from '../diagnostics/navigationDiagnostics';
import { readRequestKey, shareInFlightResponse } from './requestDeduplication';
import { prepareUploadIdempotency } from './uploadIdempotency';
import { invalidateWorkspaceBootstrap, takeWorkspaceBootstrapResponse } from './workspaceBootstrap';

export {
  clearTokenData,
  getAccessToken,
  getAccessTokenExpiry,
  getLastRefreshFailureReason,
  getSessionProfile,
  getStoredAccessToken,
  getTokenData,
  getTokenSubject,
  isAccessTokenExpired,
  refreshAccessToken,
  saveAccessToken,
  saveTokenData,
  TOKEN_STORAGE_KEY,
} from '../auth/accessToken';

const ACCOUNT_SCOPED_PATH = /^\/api\/(billing|checkout)(\/|$)/i;
const PRODUCT_COLLECTION_PATH = /^\/api\/products\/?$/i;
const FILE_UPLOAD_PATH = /^\/api\/cdn\/upload\/?$/i;

function buildHeaders(existingHeaders: HeadersInit | undefined, accessToken: string | null): Headers {
  const headers = new Headers(existingHeaders);
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  else headers.delete('Authorization');
  return headers;
}

function getBearerToken(headers: HeadersInit | undefined): string | null {
  const value = new Headers(headers).get('Authorization');
  if (!value?.toLowerCase().startsWith('bearer ')) return null;
  return value.slice('bearer '.length).trim() || null;
}

function getRequestMethod(options: RequestInit): string {
  return (options.method ?? 'GET').toUpperCase();
}

function isAuthEndpoint(url: string): boolean {
  return url === API_URLS.authLogin || url === API_URLS.authLogout;
}

function isApiRequest(requestUrl: URL): boolean {
  return requestUrl.origin === new URL(API_URLS.baseurl).origin;
}

function assertCurrentScope(version: number): void {
  if (version !== getSessionScopeVersion()) throw new DOMException('Session changed', 'AbortError');
}

/** Billing, checkout and product creation act on the workspace account that is open, so the request names it. */
function withAccountHeader(options: RequestInit, requestUrl: URL, accountId: number | null): RequestInit {
  const isAccountScoped =
    ACCOUNT_SCOPED_PATH.test(requestUrl.pathname) ||
    (getRequestMethod(options) === 'POST' && PRODUCT_COLLECTION_PATH.test(requestUrl.pathname));
  if (!accountId || !isApiRequest(requestUrl) || !isAccountScoped) return options;

  const headers = new Headers(options.headers);
  headers.set('X-TaskRite-Account-Id', String(accountId));
  return { ...options, headers };
}

async function renewExpiredToken(): Promise<string | null> {
  const accessToken = await refreshAccessToken();
  if (!accessToken && getLastRefreshFailureReason() === 'terminal') expireSession('access-token-expired');
  return accessToken;
}

function safeApiPath(url: string): string {
  try {
    return new URL(url, window.location.origin).pathname;
  } catch {
    return url.split('?')[0];
  }
}

/** Sends the request. After a 401 it is repeated once with a newer token, or the session ends. */
async function performAuthenticatedFetch(url: string, options: RequestInit): Promise<Response> {
  const scopeVersion = getSessionScopeVersion();
  const requestId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
  const path = safeApiPath(url);
  const retryWith = async (accessToken: string, diagnostic: string) => {
    recordNavigationLifecycle(diagnostic, { requestId, path });
    const retried = await fetch(url, { ...options, headers: buildHeaders(options.headers, accessToken) });
    assertCurrentScope(scopeVersion);
    return retried;
  };

  recordNavigationLifecycle('api-request-start', { requestId, path, method: getRequestMethod(options) });
  const response = await fetch(url, options);
  assertCurrentScope(scopeVersion);
  recordNavigationLifecycle('api-request-end', { requestId, path, status: response.status });
  if (response.status !== 401 || isAuthEndpoint(url)) return response;

  // Another request or tab may have refreshed the token while this one was under way.
  const latestToken = getAccessToken();
  if (latestToken && latestToken !== getBearerToken(options.headers)) {
    return retryWith(latestToken, 'api-401-retry-with-fresh-token');
  }

  const refreshedToken = await refreshAccessToken();
  assertCurrentScope(scopeVersion);
  if (refreshedToken) return retryWith(refreshedToken, 'api-401-retry-after-refresh');

  if (getLastRefreshFailureReason() === 'terminal') {
    recordNavigationLifecycle('auth-session-expired-from-api-401', { requestId, path });
    expireSession('api-401');
  }
  return response;
}

/** Fetch for signed-in requests. Rejects with an AbortError when the session or workspace changed meanwhile. */
export async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const scopeVersion = getSessionScopeVersion();
  const method = getRequestMethod(options);
  // A write may change what the startup reads return; they come from the network from now on.
  if (method !== 'GET') invalidateWorkspaceBootstrap();
  const requestUrl = new URL(url, API_URLS.baseurl);
  const accountId = getApiAccountScope();
  const upload = prepareUploadIdempotency(
    options,
    `${scopeVersion}:${accountId}:${requestUrl.href}`,
    isApiRequest(requestUrl) && method === 'POST' && FILE_UPLOAD_PATH.test(requestUrl.pathname),
  );
  const scopedOptions = withAccountHeader(upload.options, requestUrl, accountId);

  // Nothing is awaited while the token is still good, so a write is sent in the same tick as the call.
  let accessToken = getAccessToken();
  if (!accessToken && !isAuthEndpoint(url)) accessToken = await refreshAccessToken();
  if (accessToken && isAccessTokenExpired(accessToken)) accessToken = await renewExpiredToken();

  assertCurrentScope(scopeVersion);
  const isRead = method === 'GET' && !scopedOptions.body;
  if (accessToken && isRead) {
    // Startup reads are answered by one bootstrap request (see workspaceBootstrap.ts).
    const bootstrapped = await takeWorkspaceBootstrapResponse(url);
    assertCurrentScope(scopeVersion);
    if (bootstrapped) return bootstrapped;
  }
  const requestOptions: RequestInit = {
    ...scopedOptions,
    credentials: scopedOptions.credentials ?? 'include',
    headers: buildHeaders(scopedOptions.headers, accessToken),
  };
  const send = () => performAuthenticatedFetch(url, requestOptions);

  // A request with an abort signal belongs to one caller and is never shared.
  if (!isRead || requestOptions.signal) {
    const response = await send();
    upload.complete(response.ok);
    return response;
  }

  const response = await shareInFlightResponse(readRequestKey(scopeVersion, url, requestOptions.headers), send);
  assertCurrentScope(scopeVersion);
  return response;
}

export async function authPost(url: string, body: unknown): Promise<Response> {
  return authFetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

export async function authDelete(url: string): Promise<Response> {
  return authFetch(url, {
    method: 'DELETE',
  });
}

export async function authGet(url: string): Promise<Response> {
  return authFetch(url, {
    method: 'GET',
  });
}
