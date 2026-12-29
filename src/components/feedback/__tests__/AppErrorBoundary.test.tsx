import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { AppErrorBoundary } from '../AppErrorBoundary';
import { lazyWithRecovery } from '@/lib/browser/lazyWithRecovery';
import { clearClientDiagnostics, readClientDiagnostics } from '@/lib/diagnostics/clientDiagnostics';

const secret = 'private-user-token-tenant-content';
function Child({ fail }: { fail: boolean }) {
  if (fail) throw new Error(secret);
  return <p>Recovered screen</p>;
}
let errors: jest.SpyInstance;
beforeEach(() => {
  clearClientDiagnostics();
  errors = jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => errors.mockRestore());

test('render failure is accessible/localized/themed and never displays or records exception data', () => {
  render(
    <AppErrorBoundary boundary="root" locale="tr" theme="dark">
      <Child fail />
    </AppErrorBoundary>,
  );
  expect(screen.getByRole('alert')).toHaveAttribute('lang', 'tr');
  expect(screen.getByRole('alert')).toHaveClass('bg-slate-900');
  expect(screen.getByRole('button', { name: 'Tekrar dene' })).toBeEnabled();
  expect(screen.getByRole('alert')).not.toHaveTextContent(secret);
  expect(JSON.stringify(readClientDiagnostics())).not.toContain(secret);
  expect(readClientDiagnostics()[0]).toMatchObject({ kind: 'render-error', boundary: 'root' });
});

test('explicit retry remounts the failed screen; reload is user initiated', () => {
  let failing = true;
  const reload = jest.fn();
  const View = () => <Child fail={failing} />;
  render(
    <AppErrorBoundary boundary="route" locale="en" reload={reload}>
      <View />
    </AppErrorBoundary>,
  );
  expect(reload).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Reload page' }));
  expect(reload).toHaveBeenCalledTimes(1);
  failing = false;
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(screen.getByText('Recovered screen')).toBeInTheDocument();
});

test.each(['account', 'session', 'product', 'navigation'])(
  '%s reset clears a failed subtree without retaining private content',
  dimension => {
    const view = render(
      <AppErrorBoundary boundary="route" resetKey={`${dimension}:old`}>
        <Child fail />
      </AppErrorBoundary>,
    );
    view.rerender(
      <AppErrorBoundary boundary="route" resetKey={`${dimension}:new`}>
        <Child fail={false} />
      </AppErrorBoundary>,
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByText('Recovered screen')).toBeInTheDocument();
  },
);

test('lazy rejection can actually retry the loader instead of rethrowing React.lazy cached rejection', async () => {
  const loader = jest
    .fn()
    .mockRejectedValueOnce(new Error('Failed to fetch dynamically imported module: ' + secret))
    .mockResolvedValue({ default: () => <p>Chunk recovered</p> });
  const Lazy = lazyWithRecovery(loader);
  render(
    <AppErrorBoundary boundary="route" locale="en">
      <React.Suspense fallback={<p>Loading</p>}>
        <Lazy />
      </React.Suspense>
    </AppErrorBoundary>,
  );
  expect(await screen.findByRole('alert')).not.toHaveTextContent(secret);
  expect(readClientDiagnostics()[0].kind).toBe('chunk-error');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Chunk recovered')).toBeInTheDocument();
  expect(loader).toHaveBeenCalledTimes(2);
});

test('normal API error UI is left to the feature', () => {
  render(
    <AppErrorBoundary boundary="route">
      <p>Request failed: retry the form</p>
    </AppErrorBoundary>,
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(readClientDiagnostics()).toHaveLength(0);
});
