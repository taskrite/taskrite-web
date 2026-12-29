import { recordRefreshDiagnostic } from '../diagnostics/refreshDiagnostics';
import { acquireInert } from '../browser/inertLease';
// DOM visibility lock for portals outside a retained route subtree. No auth decisions or data cache.
const owners = new Set<string>();
const subscribers = new Set<() => void>();
let host: HTMLDivElement | null = null;
let previousFocus: HTMLElement | null = null;
let observer: MutationObserver | null = null;
let appRoot: HTMLElement | null = null;
let releaseRootInert: (() => void) | null = null;
let rootAriaHidden: string | null = null;
const displays = new Map<HTMLElement, { value: string; priority: string }>();
function hideBodyChild(element: HTMLElement) {
  if (element === host || element === appRoot || element.parentElement !== document.body) return;
  const value = element.style.getPropertyValue('display');
  const priority = element.style.getPropertyPriority('display');
  if (!displays.has(element) || value !== 'none' || priority !== 'important') {
    displays.set(element, { value, priority });
  }
  if (value !== 'none' || priority !== 'important') element.style.setProperty('display', 'none', 'important');
}
const events = ['click', 'pointerdown', 'mousedown', 'keydown', 'submit', 'focusin'];
function block(event: Event) {
  if (
    event instanceof KeyboardEvent &&
    (event.key === 'F5' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'r'))
  )
    return;
  if (owners.size && event.target instanceof Node && !host?.contains(event.target)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}
export function subscribeToShield(notify: () => void) {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}
export function shieldOwner() {
  return (owners.values().next().value as string | undefined) ?? null;
}
export function shieldHost() {
  return host;
}
export function acquireAuthorizationShield(owner: string) {
  if (!owners.size) {
    recordRefreshDiagnostic('authorization-pending');
    previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    host = document.createElement('div');
    host.setAttribute('data-taskrite-auth-shield', '');
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    // The application shell stays in place. Protected boundary content is transparent
    // and inert without collapsing its layout; all out-of-root portals remain hidden.
    appRoot = document.getElementById('root');
    if (appRoot) {
      releaseRootInert = acquireInert(appRoot);
      rootAriaHidden = appRoot.getAttribute('aria-hidden');
      appRoot.setAttribute('aria-hidden', 'true');
    }
    document.body.appendChild(host);
    document.body.setAttribute('data-taskrite-auth-checking', '');
    // Independent of stylesheet delivery: portals must stay closed even if CSS is unavailable.
    observer = new MutationObserver(records => {
      for (const record of records) {
        if (record.type === 'attributes' && record.target instanceof HTMLElement) hideBodyChild(record.target);
        else
          record.addedNodes.forEach(node => {
            if (node instanceof HTMLElement && node.parentElement === document.body) {
              hideBodyChild(node);
              observer?.observe(node, { attributes: true, attributeFilter: ['style'] });
            }
          });
      }
    });
    observer.observe(document.body, { childList: true });
    Array.from(document.body.children).forEach(element => {
      if (element instanceof HTMLElement && element !== host) {
        hideBodyChild(element);
        observer!.observe(element, { attributes: true, attributeFilter: ['style'] });
      }
    });
    events.forEach(event => document.addEventListener(event, block, true));
  }
  owners.add(owner);
  subscribers.forEach(notify => notify());
  return () => {
    owners.delete(owner);
    if (!owners.size) {
      recordRefreshDiagnostic('authorization-settled');
      observer?.disconnect();
      observer = null;
      displays.forEach((display, element) => {
        if (display.value) element.style.setProperty('display', display.value, display.priority);
        else element.style.removeProperty('display');
      });
      displays.clear();
      if (appRoot) {
        releaseRootInert?.();
        releaseRootInert = null;
        if (rootAriaHidden === null) appRoot.removeAttribute('aria-hidden');
        else appRoot.setAttribute('aria-hidden', rootAriaHidden);
      }
      appRoot = null;
      document.body.removeAttribute('data-taskrite-auth-checking');
      events.forEach(event => document.removeEventListener(event, block, true));
      host?.remove();
      host = null;
      if (
        previousFocus?.isConnected &&
        document.hasFocus() &&
        !previousFocus.closest('[inert],[hidden],[aria-hidden="true"]')
      )
        previousFocus.focus({ preventScroll: true });
      previousFocus = null;
    }
    subscribers.forEach(notify => notify());
  };
}
