import {
  clearClientDiagnostics,
  installClientDiagnostics,
  readClientDiagnostics,
  recordClientDiagnostic,
  subscribeClientDiagnostics,
} from '../clientDiagnostics';

beforeEach(() => {
  clearClientDiagnostics();
  jest.useFakeTimers();
  jest.setSystemTime(100000);
});
afterEach(() => jest.useRealTimers());

test('closed schema drops arbitrary secret fields; dedup/rate/memory are bounded', () => {
  recordClientDiagnostic({
    kind: 'unhandled-error',
    message: 'secret',
    url: '/tenant/7?token=private',
    token: 'private',
  } as any);
  const id = recordClientDiagnostic({ kind: 'unhandled-error' });
  expect(readClientDiagnostics()).toHaveLength(1);
  expect(id).toBe(readClientDiagnostics()[0].correlationId);
  expect(JSON.stringify(readClientDiagnostics())).not.toMatch(/secret|tenant|token|private/);
  for (let i = 0; i < 100; i++) {
    jest.advanceTimersByTime(11000);
    recordClientDiagnostic({ kind: 'render-error' });
  }
  expect(readClientDiagnostics()).toHaveLength(40);
});

test('all categories share a rate budget; invalid vitals and kind cannot increase cardinality', () => {
  for (let i = 0; i < 4; i++) {
    for (const kind of ['unhandled-error', 'unhandled-rejection', 'render-error', 'chunk-error'] as const)
      recordClientDiagnostic({ kind });
    for (const metric of ['CLS', 'FID', 'FCP', 'LCP', 'TTFB'])
      recordClientDiagnostic({ kind: 'web-vital', metric, value: 1 });
    jest.advanceTimersByTime(10001);
  }
  expect(readClientDiagnostics()).toHaveLength(20);
  recordClientDiagnostic({ kind: 'web-vital', metric: '/private-url', value: 1 });
  recordClientDiagnostic({ kind: 'web-vital', metric: 'LCP', value: NaN });
  recordClientDiagnostic({ kind: 'private-token' } as any);
  expect(readClientDiagnostics()).toHaveLength(20);
});

test('consumer failure cannot break error reporting; events are immutable', () => {
  const dispose = subscribeClientDiagnostics(() => {
    throw new Error('sink unavailable');
  });
  expect(() => recordClientDiagnostic({ kind: 'render-error' })).not.toThrow();
  const copy = readClientDiagnostics();
  copy.length = 0;
  expect(readClientDiagnostics()).toHaveLength(1);
  dispose();
});

test('global error/rejection hooks install once, clear at session change and remove on cleanup', () => {
  const dispose = installClientDiagnostics();
  expect(installClientDiagnostics()).toBe(dispose);
  window.dispatchEvent(new ErrorEvent('error', { message: 'secret-url', error: new Error('private') }));
  const rejection = new Event('unhandledrejection');
  Object.defineProperty(rejection, 'reason', { value: 'secret' });
  window.dispatchEvent(rejection);
  expect(readClientDiagnostics().map(e => e.kind)).toEqual(['unhandled-error', 'unhandled-rejection']);
  expect(JSON.stringify(readClientDiagnostics())).not.toMatch(/secret|private/);
  window.dispatchEvent(new Event('taskrite:session-scope-reset'));
  expect(readClientDiagnostics()).toHaveLength(0);
  dispose();
  window.dispatchEvent(new ErrorEvent('error'));
  expect(readClientDiagnostics()).toHaveLength(0);
  expect(window.taskriteClientDiagnostics).toBeUndefined();
});

test('valid Web Vitals store only a safe metric/value and generated correlation ID', () => {
  recordClientDiagnostic({
    kind: 'web-vital',
    metric: 'LCP',
    value: 1234.56789,
    id: 'private-navigation-id',
    entries: [{ url: 'secret' }],
  } as any);
  expect(readClientDiagnostics()[0]).toMatchObject({ kind: 'web-vital', metric: 'LCP', value: 1234.568 });
  expect(JSON.stringify(readClientDiagnostics())).not.toMatch(/private|secret|navigation/);
});
