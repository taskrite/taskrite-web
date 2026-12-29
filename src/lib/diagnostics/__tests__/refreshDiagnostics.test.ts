import { installRefreshDiagnostics, recordRefreshDiagnostic } from '../refreshDiagnostics';

test('diagnostics are opt-in, bounded, distinguish document identity and never record token values or URLs', () => {
  sessionStorage.clear();
  installRefreshDiagnostics();
  const diagnostics = window.taskriteRefreshDiagnostics!;
  diagnostics.stop();
  diagnostics.clear();
  recordRefreshDiagnostic('workspace-validation-start');
  expect(diagnostics.read()).toEqual([]);
  diagnostics.start();
  recordRefreshDiagnostic('workspace-validation-start');
  recordRefreshDiagnostic('https://example.invalid/?token=SECRET');
  for (let i = 0; i < 100; i++) recordRefreshDiagnostic('focus');
  const entries = diagnostics.read();
  expect(entries).toHaveLength(80);
  expect(new Set(entries.map(e => e.documentId)).size).toBe(1);
  expect(JSON.stringify(entries)).not.toMatch(/SECRET|https|accessToken|email/);
  diagnostics.stop();
  const count = diagnostics.read().length;
  recordRefreshDiagnostic('authorization-pending');
  expect(diagnostics.read()).toHaveLength(count);
  diagnostics.clear();
});
