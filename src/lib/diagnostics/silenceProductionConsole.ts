type ConsoleMethod =
  | 'debug'
  | 'error'
  | 'group'
  | 'groupCollapsed'
  | 'groupEnd'
  | 'info'
  | 'log'
  | 'table'
  | 'time'
  | 'timeEnd'
  | 'trace'
  | 'warn';

const silencedMethods: ConsoleMethod[] = [
  'debug',
  'error',
  'group',
  'groupCollapsed',
  'groupEnd',
  'info',
  'log',
  'table',
  'time',
  'timeEnd',
  'trace',
  'warn',
];

const benignResizeObserverMessages = [
  'ResizeObserver loop completed with undelivered notifications.',
  'ResizeObserver loop limit exceeded',
];

function isBenignResizeObserverMessage(value: unknown): boolean {
  const message = value instanceof Error ? value.message : typeof value === 'string' ? value : '';

  return benignResizeObserverMessages.some(knownMessage => message.includes(knownMessage));
}

function installBenignResizeObserverErrorFilter(): void {
  if (typeof window === 'undefined') return;
  const marker = '__taskriteResizeObserverErrorFilterInstalled';
  const globalWindow = window as Window & { [marker]?: boolean };
  if (globalWindow[marker]) return;
  globalWindow[marker] = true;

  window.addEventListener(
    'error',
    event => {
      if (!isBenignResizeObserverMessage(event.message) && !isBenignResizeObserverMessage(event.error)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
    },
    true,
  );

  window.addEventListener(
    'unhandledrejection',
    event => {
      if (!isBenignResizeObserverMessage(event.reason)) return;
      event.stopImmediatePropagation();
      event.preventDefault();
    },
    true,
  );
}

function silenceProductionConsole(): void {
  if (!import.meta.env.PROD) return;
  if (import.meta.env.VITE_ENABLE_CLIENT_CONSOLE === 'true') return;
  if (typeof window === 'undefined') return;

  const noop = () => {};
  silencedMethods.forEach(method => {
    window.console[method] = noop as never;
  });
}

installBenignResizeObserverErrorFilter();
silenceProductionConsole();
