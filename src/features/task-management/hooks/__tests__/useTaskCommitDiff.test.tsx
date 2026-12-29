import { act, renderHook } from '@testing-library/react';
import { useTaskCommitDiff } from '../useTaskCommitDiff';
import { authFetch } from '@/lib/api/apiClient';
import { resetSessionScope } from '@/lib/auth/sessionScope';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1 } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentProductId: 10, currentAccountId: 2 }) }));
function deferred() {
  let resolve!: (value: any) => void;
  const promise = new Promise<any>(yes => {
    resolve = yes;
  });
  return { promise, resolve };
}
const response = (diff: string) => ({ ok: true, json: async () => ({ diff }) });
beforeEach(() => {
  (authFetch as jest.Mock).mockReset();
});

test('last diff request wins even when the older response ignores abort', async () => {
  const a = deferred(),
    b = deferred();
  (authFetch as jest.Mock).mockReturnValueOnce(a.promise).mockReturnValueOnce(b.promise);
  const { result } = renderHook(() => useTaskCommitDiff(10, 1, 'branch', 'en'));
  let first!: Promise<void>, second!: Promise<void>;
  act(() => {
    first = result.current.fetchCommitDiff('first');
    second = result.current.fetchCommitDiff('second');
  });
  await act(async () => {
    b.resolve(response('new'));
    await second;
    a.resolve(response('old'));
    await first;
  });
  expect(result.current.commitDiffModal).toMatchObject({ sha: 'second', rawDiff: 'new', loading: false });
});

test.each(['close', 'product', 'task', 'session', 'unmount'])(
  '%s cancels and fences an in-flight diff',
  async change => {
    const pending = deferred();
    (authFetch as jest.Mock).mockReturnValue(pending.promise);
    const { result, rerender, unmount } = renderHook(
      ({ product, task }) => useTaskCommitDiff(product, task, 'branch', 'en'),
      { initialProps: { product: 10, task: 1 } },
    );
    let done!: Promise<void>;
    act(() => {
      done = result.current.fetchCommitDiff('sha');
    });
    const signal = (authFetch as jest.Mock).mock.calls[0][1].signal;
    if (change === 'close') act(() => result.current.setCommitDiffModal(null));
    if (change === 'product') rerender({ product: 20, task: 1 });
    if (change === 'task') rerender({ product: 10, task: 2 });
    if (change === 'session') act(() => resetSessionScope());
    if (change === 'unmount') unmount();
    expect(signal.aborted).toBe(true);
    await act(async () => {
      pending.resolve(response('private-old-scope'));
      await done;
    });
    if (change !== 'unmount') expect(result.current.commitDiffModal).toBeNull();
  },
);

test('request failure is localized without exposing the server exception', async () => {
  (authFetch as jest.Mock).mockRejectedValue(new Error('secret-token'));
  const { result } = renderHook(() => useTaskCommitDiff(10, 1, 'branch', 'tr'));
  await act(async () => {
    await result.current.fetchCommitDiff('sha');
  });
  expect(result.current.commitDiffModal).toMatchObject({ loading: false, error: 'Diff alınırken hata oluştu.' });
  expect(JSON.stringify(result.current.commitDiffModal)).not.toContain('secret-token');
});
