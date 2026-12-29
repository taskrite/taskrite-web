import { recordRefreshDiagnostic } from './refreshDiagnostics';

export type ClientDiagnosticKind =
  'unhandled-error' | 'unhandled-rejection' | 'render-error' | 'chunk-error' | 'web-vital';
type Boundary = 'root' | 'route';
type VitalName = 'CLS' | 'FID' | 'FCP' | 'LCP' | 'TTFB';
export type ClientDiagnostic = Readonly<{
  kind: ClientDiagnosticKind;
  correlationId: string;
  at: number;
  boundary?: Boundary;
  metric?: VitalName;
  value?: number;
}>;
const kinds = new Set(['unhandled-error', 'unhandled-rejection', 'render-error', 'chunk-error', 'web-vital']);
const metrics = new Set(['CLS', 'FID', 'FCP', 'LCP', 'TTFB']);
const entries: ClientDiagnostic[] = [];
const recent = new Map<string, { at: number; id: string }>();
const listeners = new Set<(entry: ClientDiagnostic) => void>();
let admitted: number[] = [];
let sequence = 0;

// Closed schema: never copy error messages, stacks, URLs, labels, tenant IDs or arbitrary fields.
// Local, bounded diagnostics build on the existing per-tab lifecycle collector; no network sink.
export function recordClientDiagnostic(input: {
  kind: ClientDiagnosticKind;
  boundary?: Boundary;
  metric?: string;
  value?: number;
}): string {
  if (!kinds.has(input.kind)) return '';
  if (
    input.kind === 'web-vital' &&
    (!metrics.has(input.metric ?? '') || !Number.isFinite(input.value) || input.value! < 0)
  )
    return '';
  const now = Date.now();
  const boundary = input.boundary === 'root' || input.boundary === 'route' ? input.boundary : undefined;
  const key = `${input.kind}:${boundary ?? ''}:${input.kind === 'web-vital' ? input.metric : ''}`;
  const previous = recent.get(key);
  if (previous && now - previous.at < 10_000) return previous.id;
  admitted = admitted.filter(at => now - at < 60_000);
  if (admitted.length >= 20) return '';
  const correlationId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `client-${now.toString(36)}-${(++sequence).toString(36)}`;
  const entry: ClientDiagnostic = Object.freeze({
    kind: input.kind,
    correlationId,
    at: now,
    ...(boundary ? { boundary } : {}),
    ...(input.kind === 'web-vital'
      ? { metric: input.metric as VitalName, value: Math.round(Math.min(input.value!, 100_000_000) * 1000) / 1000 }
      : {}),
  });
  admitted.push(now);
  recent.set(key, { at: now, id: correlationId });
  entries.push(entry);
  if (entries.length > 40) entries.shift();
  try {
    recordRefreshDiagnostic('client-diagnostic');
  } catch {
    /* Diagnostics never block the app. */
  }
  for (const listener of listeners) {
    try {
      listener(entry);
    } catch {
      /* A diagnostic consumer is best effort. */
    }
  }
  return correlationId;
}

export function readClientDiagnostics(): ClientDiagnostic[] {
  return entries.map(entry => ({ ...entry }));
}
export function clearClientDiagnostics() {
  entries.length = 0;
  recent.clear();
  admitted = [];
}
export function subscribeClientDiagnostics(listener: (entry: ClientDiagnostic) => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function isChunkFailure(error: unknown): boolean {
  // Only classify a few known browser errors; the message itself is never retained.
  try {
    return (
      error instanceof Error &&
      /ChunkLoadError|Loading chunk .+ failed|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
        error.message,
      )
    );
  } catch {
    return false;
  }
}

declare global {
  interface Window {
    taskriteClientDiagnostics?: { read: typeof readClientDiagnostics; clear: typeof clearClientDiagnostics };
  }
}
let uninstall: (() => void) | undefined;
export function installClientDiagnostics(): () => void {
  if (typeof window === 'undefined') return () => {};
  if (uninstall) return uninstall;
  const error = (event: ErrorEvent) => {
    if (/^ResizeObserver loop (?:limit exceeded|completed with undelivered notifications\.)$/.test(event.message))
      return;
    recordClientDiagnostic({ kind: isChunkFailure(event.error) ? 'chunk-error' : 'unhandled-error' });
  };
  const rejection = (event: PromiseRejectionEvent) =>
    recordClientDiagnostic({ kind: isChunkFailure(event.reason) ? 'chunk-error' : 'unhandled-rejection' });
  window.addEventListener('error', error);
  window.addEventListener('unhandledrejection', rejection);
  window.addEventListener('taskrite:session-scope-reset', clearClientDiagnostics);
  window.taskriteClientDiagnostics = { read: readClientDiagnostics, clear: clearClientDiagnostics };
  uninstall = () => {
    window.removeEventListener('error', error);
    window.removeEventListener('unhandledrejection', rejection);
    window.removeEventListener('taskrite:session-scope-reset', clearClientDiagnostics);
    delete window.taskriteClientDiagnostics;
    uninstall = undefined;
    clearClientDiagnostics();
  };
  return uninstall;
}
