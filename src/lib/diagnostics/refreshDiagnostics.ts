// Opt-in, per-tab lifecycle evidence. No tokens, URLs, form values, labels or HTTP bodies.
const enabledKey = 'taskrite.refreshDiagnostics.enabled';
const eventsKey = 'taskrite.refreshDiagnostics.events';
const documentId =
  typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `doc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const allowed = new Set([
  'document-start',
  'diagnostics-start',
  'focus',
  'blur',
  'resize',
  'visibilitychange',
  'pageshow',
  'pagehide',
  'beforeunload',
  'profile-updated',
  'workspace-return-ignored-visible-focus',
  'workspace-return',
  'workspace-validation-start',
  'workspace-validation-end',
  'authorization-pending',
  'authorization-settled',
  'AuthProvider-mounted',
  'AuthProvider-unmounted',
  'InnerApp-mounted',
  'InnerApp-unmounted',
  'ResponsiveLayout-mounted',
  'ResponsiveLayout-unmounted',
  'ResponsiveLayout-scope-changed',
  'auth-session-applied',
  'auth-refresh-timer-fired',
  'auth-refresh-success',
  'auth-cross-tab-token-updated',
  'auth-cross-tab-session-end',
  'auth-session-cleared',
  'client-diagnostic',
]);
type Entry = {
  event: string;
  documentId: string;
  at: number;
  visibility: string;
  navigationType: string;
  discarded: boolean;
};
let enabled = false;
let events: Entry[] = [];
function load() {
  try {
    return (JSON.parse(sessionStorage.getItem(eventsKey) || '[]') as Entry[])
      .filter(e => allowed.has(e.event) && typeof e.documentId === 'string')
      .slice(-80);
  } catch {
    return [];
  }
}
export function recordRefreshDiagnostic(event: string) {
  if (!enabled || !allowed.has(event)) return;
  const navigation = performance.getEntriesByType?.('navigation')?.[0] as PerformanceNavigationTiming | undefined;
  events = [
    ...events.slice(-79),
    {
      event,
      documentId,
      at: Date.now(),
      visibility: document.visibilityState,
      navigationType: navigation?.type || 'unknown',
      discarded: Boolean((document as Document & { wasDiscarded?: boolean }).wasDiscarded),
    },
  ];
  try {
    sessionStorage.setItem(eventsKey, JSON.stringify(events));
  } catch {
    /* Local diagnostic only. */
  }
}
declare global {
  interface Window {
    taskriteRefreshDiagnostics?: { start: () => void; stop: () => void; read: () => Entry[]; clear: () => void };
  }
}
export function installRefreshDiagnostics() {
  if (window.taskriteRefreshDiagnostics) return;
  events = load();
  try {
    enabled = sessionStorage.getItem(enabledKey) === '1';
  } catch {
    enabled = false;
  }
  window.taskriteRefreshDiagnostics = {
    start: () => {
      enabled = true;
      try {
        sessionStorage.setItem(enabledKey, '1');
      } catch {
        /* non-critical; safe to ignore */
      }
      recordRefreshDiagnostic('diagnostics-start');
    },
    stop: () => {
      enabled = false;
      try {
        sessionStorage.removeItem(enabledKey);
      } catch {
        /* non-critical; safe to ignore */
      }
    },
    read: () => events.map(e => ({ ...e })),
    clear: () => {
      events = [];
      try {
        sessionStorage.removeItem(eventsKey);
      } catch {
        /* non-critical; safe to ignore */
      }
    },
  };
  recordRefreshDiagnostic('document-start');
  ['focus', 'blur', 'resize', 'pageshow', 'pagehide', 'beforeunload'].forEach(event =>
    window.addEventListener(event, () => recordRefreshDiagnostic(event)),
  );
  document.addEventListener('visibilitychange', () => recordRefreshDiagnostic('visibilitychange'));
  window.addEventListener('taskrite:profile-updated', () => recordRefreshDiagnostic('profile-updated'));
}
