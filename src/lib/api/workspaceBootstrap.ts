import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '../auth/workspaceAuthorizationEvents';

/**
 * Before the first workspace screen the app reads, one after another: workspace accounts,
 * products, the role catalog, then the selected product's role, department and permissions. Each read waits
 * for the previous one, so the screen waited for several network round trips. GET /api/workspace/bootstrap
 * returns all of them at once, each entry holding exactly the body of its own endpoint.
 *
 * authFetch asks this module first for those reads. The existing callers keep their own requests and all of
 * their validation; they simply get the answer from the bootstrap response instead of the network.
 *
 * Rules that keep this safe:
 * - Only successful entries exist; anything missing, failed or late goes to its own endpoint as before.
 * - One bootstrap per signed-in user and page load; entries are served for a short window only.
 * - Any write (non-GET request) or workspace authorization change drops the entries.
 * - Signing out or switching users forgets everything.
 */

type Entry = { status: number; body: unknown };
type Config = {
  baseUrl: string;
  fetch: (url: string) => Promise<Response>;
  subject: () => string | null;
};
type State = { subject: string; promise: Promise<void>; entries: Map<string, Entry> | null; expiresAt: number };

export const WORKSPACE_BOOTSTRAP_TTL_MS = 15_000;
const PRODUCT_PREFERENCE_KEY = (subject: string) => `taskrite.product.v2.${subject}`;

// Paths (lower case) of the reads the bootstrap response can answer.
const BOOTSTRAPPED_PATHS = [
  /^\/api\/workspace-accounts$/,
  /^\/api\/products$/,
  /^\/api\/products\/roles$/,
  /^\/api\/products\/user\/role\/\d+$/,
  /^\/api\/products\/\d+\/tickets\/user-department$/,
  /^\/api\/productusermanagement\/\d+\/users\/\d+\/permissions$/,
];

let config: Config | null = null;
let state: State | null = null;

/** Turns the bootstrap on (the app entry does this; tests and other bundles leave it off). */
export function enableWorkspaceBootstrap(next: Config): void {
  const first = config === null;
  config = next;
  if (first && typeof window !== 'undefined') {
    window.addEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidateWorkspaceBootstrap);
  }
}

/** Test hook: back to the initial, disabled state. */
export function disableWorkspaceBootstrap(): void {
  if (config && typeof window !== 'undefined') {
    window.removeEventListener(WORKSPACE_AUTHORIZATION_CHANGED_EVENT, invalidateWorkspaceBootstrap);
  }
  config = null;
  state = null;
}

/** Drops served entries but remembers that this user's bootstrap already ran. */
export function invalidateWorkspaceBootstrap(): void {
  if (state) state = { ...state, entries: null };
}

/** Sign-out or user switch: forget everything, so the next user gets their own bootstrap. */
export function resetWorkspaceBootstrap(): void {
  state = null;
}

/** Stable key for an API URL: lower-case path without trailing slash, query parameters sorted. */
export function workspaceBootstrapKey(url: string, baseUrl: string): string | null {
  let parsed: URL;
  let base: URL;
  try {
    base = new URL(baseUrl);
    parsed = new URL(url, base);
  } catch {
    return null;
  }
  if (parsed.origin !== base.origin) return null;
  const path = parsed.pathname.toLowerCase().replace(/\/+$/, '');
  const query = [...parsed.searchParams.entries()]
    .map(([name, value]) => `${encodeURIComponent(name.toLowerCase())}=${encodeURIComponent(value)}`)
    .sort()
    .join('&');
  return query ? `${path}?${query}` : path;
}

function isBootstrapped(key: string): boolean {
  const path = key.split('?')[0];
  return BOOTSTRAPPED_PATHS.some(pattern => pattern.test(path));
}

function productHint(subject: string): number | null {
  try {
    const value = Number(window.localStorage.getItem(PRODUCT_PREFERENCE_KEY(subject)));
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function parseEntries(data: unknown, baseUrl: string): Map<string, Entry> | null {
  const raw = (data as { entries?: unknown } | null)?.entries;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const entries = new Map<string, Entry>();
  for (const [path, value] of Object.entries(raw as Record<string, unknown>)) {
    const entry = value as { status?: unknown; body?: unknown } | null;
    const key = workspaceBootstrapKey(path, baseUrl);
    // Successful reads only; anything else is read from its own endpoint.
    if (!key || !isBootstrapped(key) || entry?.status !== 200 || !('body' in entry)) continue;
    entries.set(key, { status: 200, body: entry.body });
  }
  return entries;
}

function start(current: Config, subject: string): State {
  const hint = productHint(subject);
  const url = `${current.baseUrl}/api/workspace/bootstrap${hint ? `?productId=${hint}` : ''}`;
  const next: State = { subject, entries: null, expiresAt: 0, promise: Promise.resolve() };
  next.promise = current
    .fetch(url)
    .then(async response => {
      if (!response.ok) return;
      const entries = parseEntries(await response.json(), current.baseUrl);
      // Ignore a response that arrives after sign-out, a user switch or an invalidation.
      if (state === next && entries) state = { ...next, entries, expiresAt: Date.now() + WORKSPACE_BOOTSTRAP_TTL_MS };
    })
    .catch(() => {
      /* Every read falls back to its own endpoint. */
    });
  return next;
}

/**
 * The bootstrap's answer for a GET request, or null when the request must go to the network.
 * The first eligible read of a signed-in user starts the bootstrap; the reads behind it wait for it.
 */
export async function takeWorkspaceBootstrapResponse(url: string): Promise<Response | null> {
  const current = config;
  if (!current) return null;
  const key = workspaceBootstrapKey(url, current.baseUrl);
  if (!key || !isBootstrapped(key)) return null;
  const subject = current.subject();
  if (!subject) return null;
  if (!state || state.subject !== subject) state = start(current, subject);
  const pending = state;
  await pending.promise;
  const ready = state;
  if (!ready || ready.subject !== subject || !ready.entries || Date.now() > ready.expiresAt) return null;
  const entry = ready.entries.get(key);
  if (!entry) return null;
  return new Response(JSON.stringify(entry.body), {
    status: entry.status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
