import { recordRefreshDiagnostic } from './refreshDiagnostics';
const LAST_ACTION_STORAGE_KEY = 'taskrite.navigation.lastAction';
const LAST_LIFECYCLE_STORAGE_KEY = 'taskrite.navigation.last-lifecycle';
const LIFECYCLE_EVENTS_STORAGE_KEY = 'taskrite.navigation.lifecycle-events';
const APP_STARTED_AT = Date.now();
const APP_INSTANCE_ID =
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

type NavigationAction = {
  type: string;
  label?: string;
  tag?: string;
  route: string;
  timestamp: string;
};

function isDevelopment() {
  return import.meta.env.DEV && typeof window !== 'undefined';
}

export function getAppInstanceId() {
  return APP_INSTANCE_ID;
}

function getElementLabel(element: Element | null): string | undefined {
  if (!element) return undefined;
  const ariaLabel = element.getAttribute('aria-label');
  if (ariaLabel) return ariaLabel.slice(0, 80);
  const title = element.getAttribute('title');
  if (title) return title.slice(0, 80);
  const text = element.textContent?.replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, 80) : undefined;
}

function rememberAction(action: Omit<NavigationAction, 'route' | 'timestamp'>) {
  if (!isDevelopment()) return;
  const payload: NavigationAction = {
    ...action,
    route: window.location.pathname,
    timestamp: new Date().toISOString(),
  };

  try {
    window.sessionStorage.setItem(LAST_ACTION_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Diagnostic only.
  }
}

function readLastAction(): NavigationAction | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_ACTION_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as NavigationAction) : null;
  } catch {
    return null;
  }
}

function writeLifecycleTrace(trigger: string, extra: Record<string, unknown> = {}) {
  if (!isDevelopment()) return;
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const trace = {
    timestamp: new Date().toISOString(),
    appInstanceId: APP_INSTANCE_ID,
    uptimeMs: Date.now() - APP_STARTED_AT,
    pathname: window.location.pathname,
    navigationType: navigation?.type,
    trigger,
    lastAction: readLastAction(),
    visibilityState: document.visibilityState,
    online: navigator.onLine,
    wasDiscarded: Boolean((document as Document & { wasDiscarded?: boolean }).wasDiscarded),
    ...extra,
  };

  try {
    window.sessionStorage.setItem(LAST_LIFECYCLE_STORAGE_KEY, JSON.stringify(trace));
    const existing = JSON.parse(window.sessionStorage.getItem(LIFECYCLE_EVENTS_STORAGE_KEY) || '[]') as unknown[];
    window.sessionStorage.setItem(LIFECYCLE_EVENTS_STORAGE_KEY, JSON.stringify([...existing.slice(-9), trace]));
  } catch {
    // Diagnostic only.
  }
}

export function recordNavigationLifecycle(trigger: string, extra: Record<string, unknown> = {}) {
  recordRefreshDiagnostic(trigger);
  writeLifecycleTrace(trigger, extra);
}

export function installNavigationDiagnostics() {
  if (!isDevelopment()) return;

  writeLifecycleTrace('app-start');

  document.addEventListener(
    'click',
    event => {
      const target = event.target instanceof Element ? event.target.closest("button,a,[role='button']") : null;
      if (!target) return;
      rememberAction({
        type: target.tagName.toLowerCase() === 'a' ? 'anchor-click' : 'button-click',
        tag: target.tagName.toLowerCase(),
        label: getElementLabel(target),
      });
    },
    true,
  );

  document.addEventListener(
    'submit',
    event => {
      rememberAction({
        type: 'native-form-submit',
        tag: event.target instanceof Element ? event.target.tagName.toLowerCase() : undefined,
        label: getElementLabel(event.target instanceof Element ? event.target : null),
      });
      recordNavigationLifecycle('form-submit', {
        defaultPrevented: event.defaultPrevented,
      });
    },
    true,
  );

  window.addEventListener('beforeunload', () => recordNavigationLifecycle('beforeunload'));
  window.addEventListener('pagehide', event => recordNavigationLifecycle('pagehide', { persisted: event.persisted }));
  window.addEventListener('pageshow', event => recordNavigationLifecycle('pageshow', { persisted: event.persisted }));
  window.addEventListener('unload', () => recordNavigationLifecycle('unload'));
  window.addEventListener('online', () => recordNavigationLifecycle('online'));
  window.addEventListener('offline', () => recordNavigationLifecycle('offline'));
  window.addEventListener('focus', () => recordNavigationLifecycle('focus'));
  window.addEventListener('blur', () => recordNavigationLifecycle('blur'));
  window.addEventListener('popstate', () => recordNavigationLifecycle('popstate'));
  window.addEventListener('hashchange', () => recordNavigationLifecycle('hashchange'));
  document.addEventListener('visibilitychange', () =>
    recordNavigationLifecycle('visibilitychange', { visibilityState: document.visibilityState }),
  );
  document.addEventListener('freeze', () => recordNavigationLifecycle('freeze'));
  document.addEventListener('resume', () => recordNavigationLifecycle('resume'));
  window.addEventListener('unhandledrejection', event => {
    const reason = event.reason instanceof Error ? event.reason.message : String(event.reason ?? '');
    recordNavigationLifecycle('unhandledrejection', { reason });
    if (/chunk|loading css chunk|import/i.test(reason)) {
      recordNavigationLifecycle('chunk-load-error', { reason });
    }
  });
  window.addEventListener('error', event => {
    recordNavigationLifecycle('unhandled-error', {
      message: event.message,
      source: event.filename,
      line: event.lineno,
    });
  });

  const originalPushState = window.history.pushState;
  const originalReplaceState = window.history.replaceState;
  window.history.pushState = function pushStateWithDiagnostics(...args) {
    recordNavigationLifecycle('history.pushState', { url: String(args[2] ?? '') });
    return originalPushState.apply(this, args);
  };
  window.history.replaceState = function replaceStateWithDiagnostics(...args) {
    recordNavigationLifecycle('history.replaceState', { url: String(args[2] ?? '') });
    return originalReplaceState.apply(this, args);
  };
}
