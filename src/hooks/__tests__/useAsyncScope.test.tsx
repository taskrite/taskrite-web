import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { useAsyncScope, useLatestRequest } from '../useAsyncScope';
import { resetSessionScope } from '@/lib/auth/sessionScope';

jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1 } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentProductId: 1, currentAccountId: 1 }) }));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
function usePreview(identity: string) {
  const scope = useAsyncScope(identity);
  const requests = useLatestRequest(scope);
  const [state, setState] = React.useState({ data: '', loading: false, error: '' });
  const run = async (promise: Promise<string>) => {
    const request = requests.begin();
    setState(current => ({ ...current, loading: true, error: '' }));
    try {
      const data = await promise;
      if (request.isCurrent()) setState(current => ({ ...current, data }));
    } catch (error) {
      if (request.isCurrent()) setState(current => ({ ...current, error: (error as Error).message }));
    } finally {
      if (request.isCurrent()) setState(current => ({ ...current, loading: false }));
    }
    return request;
  };
  return { state, run, ...requests, scope };
}

test('last intent wins when abort is ignored; stale error/finally cannot alter current loading', async () => {
  const { result } = renderHook(() => usePreview('same'));
  const a = deferred<string>(),
    b = deferred<string>();
  let first!: Promise<unknown>, second!: Promise<unknown>;
  act(() => {
    first = result.current.run(a.promise);
    second = result.current.run(b.promise);
  });
  await act(async () => {
    a.reject(new Error('stale'));
    await first;
  });
  expect(result.current.state).toEqual({ data: '', loading: true, error: '' });
  await act(async () => {
    b.resolve('B');
    await second;
  });
  expect(result.current.state).toEqual({ data: 'B', loading: false, error: '' });
});

test('B completes before A and remains visible', async () => {
  const { result } = renderHook(() => usePreview('same'));
  const a = deferred<string>(),
    b = deferred<string>();
  let first!: Promise<unknown>, second!: Promise<unknown>;
  act(() => {
    first = result.current.run(a.promise);
    second = result.current.run(b.promise);
  });
  await act(async () => {
    b.resolve('B');
    await second;
    a.resolve('A');
    await first;
  });
  expect(result.current.state.data).toBe('B');
});

test.each(['product', 'account', 'logout'])('%s change invalidates ownership before passive effects', change => {
  const { result, rerender } = renderHook(({ identity }) => usePreview(identity), {
    initialProps: { identity: 'initial' },
  });
  const token = result.current.begin();
  rerender({ identity: change });
  expect(token.signal.aborted).toBe(true);
  expect(token.isCurrent()).toBe(false);
});

test('session reset synchronously rejects old tokens, including before rerender', () => {
  const { result } = renderHook(() => usePreview('same'));
  const token = result.current.begin();
  act(() => {
    resetSessionScope();
    expect(token.isCurrent()).toBe(false);
  });
  expect(token.signal.aborted).toBe(true);
});

test('cancel/reopen and unmount abort prior ownership', () => {
  const { result, unmount } = renderHook(() => usePreview('same'));
  const first = result.current.begin();
  act(() => result.current.cancel());
  const second = result.current.begin();
  expect(first.isCurrent()).toBe(false);
  expect(second.isCurrent()).toBe(true);
  unmount();
  expect(second.signal.aborted).toBe(true);
  expect(second.isCurrent()).toBe(false);
});

test('latest request error is visible and same-scope retry recovers', async () => {
  const { result } = renderHook(() => usePreview('same'));
  await act(async () => {
    await result.current.run(Promise.reject(new Error('current')));
  });
  expect(result.current.state.error).toBe('current');
  await act(async () => {
    await result.current.run(Promise.resolve('retry'));
  });
  expect(result.current.state).toEqual({ data: 'retry', loading: false, error: '' });
});

test('StrictMode setup/cleanup rejects the first effect token and preserves second ownership', () => {
  const tokens: ReturnType<ReturnType<typeof useLatestRequest>['begin']>[] = [];
  renderHook(
    () => {
      const scope = useAsyncScope('same');
      const requests = useLatestRequest(scope);
      React.useEffect(() => {
        tokens.push(requests.begin());
      }, [requests]);
    },
    { reactStrictMode: true },
  );
  expect(tokens).toHaveLength(2);
  expect(tokens[0].isCurrent()).toBe(false);
  expect(tokens[1].isCurrent()).toBe(true);
});
