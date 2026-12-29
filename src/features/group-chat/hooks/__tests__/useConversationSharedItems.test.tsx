import { act, renderHook } from '@testing-library/react';
import { useConversationSharedItems } from '../useConversationSharedItems';
import { authFetch } from '@/lib/api/apiClient';
import { resetSessionScope } from '@/lib/auth/sessionScope';
import { ApiError } from '@/lib/api/apiErrors';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1 } }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentProductId: 1, currentAccountId: mockAccountId }),
}));
let mockAccountId = 1;

function deferred() {
  let resolve!: (value: any) => void;
  const promise = new Promise<any>(r => {
    resolve = r;
  });
  return { promise, resolve };
}
const items = (id: number) => ({ tasks: [{ taskId: id }] as any[], tickets: [] });
const response = (status: number, data: unknown = {}) => ({ ok: status === 200, status, json: async () => data });
beforeEach(() => {
  (authFetch as jest.Mock).mockReset();
  mockAccountId = 1;
});

test.each(['conversation', 'product', 'session', 'unmount'])(
  '%s change fences shared item primary responses',
  async change => {
    const old = deferred();
    (authFetch as jest.Mock).mockReturnValue(old.promise);
    const fallback = jest.fn();
    const { result, rerender, unmount } = renderHook(
      ({ product, group }) => useConversationSharedItems(product, group, fallback),
      { initialProps: { product: 1, group: 1 } },
    );
    let done!: Promise<any>;
    act(() => {
      done = result.current.load(1);
    });
    const signal = (authFetch as jest.Mock).mock.calls[0][1].signal;
    if (change === 'conversation') rerender({ product: 1, group: 2 });
    if (change === 'product') rerender({ product: 2, group: 1 });
    if (change === 'session') act(() => resetSessionScope());
    if (change === 'unmount') unmount();
    expect(signal.aborted).toBe(true);
    await act(async () => {
      old.resolve(response(200, items(111)));
      await done;
    });
    if (change !== 'unmount') expect(result.current.items).toEqual({ tasks: [], tickets: [] });
    expect(fallback).not.toHaveBeenCalled();
  },
);

test.each([401, 403, 404])('%s denial never reads history as a fallback', async status => {
  (authFetch as jest.Mock).mockResolvedValue(response(status));
  const fallback = jest.fn().mockResolvedValue(items(111));
  const { result } = renderHook(() => useConversationSharedItems(1, 1, fallback));
  await act(async () => {
    await result.current.load(1);
  });
  expect(result.current.items.tasks).toEqual([]);
  expect(result.current.loading).toBe(false);
  expect(fallback).not.toHaveBeenCalled();
});

test('late history fallback cannot overwrite current conversation or clear its loading flag', async () => {
  const oldHistory = deferred(),
    newPrimary = deferred();
  const fallback = jest.fn().mockReturnValue(oldHistory.promise);
  (authFetch as jest.Mock).mockResolvedValueOnce(response(503)).mockReturnValueOnce(newPrimary.promise);
  const { result, rerender } = renderHook(({ group }) => useConversationSharedItems(1, group, fallback), {
    initialProps: { group: 1 },
  });
  let oldDone!: Promise<any>, newDone!: Promise<any>;
  await act(async () => {
    oldDone = result.current.load(1);
    await Promise.resolve();
  });
  expect(fallback).toHaveBeenCalledTimes(1);
  const signal = fallback.mock.calls[0][1];
  rerender({ group: 2 });
  act(() => {
    newDone = result.current.load(2);
  });
  expect(signal.aborted).toBe(true);
  await act(async () => {
    oldHistory.resolve(items(111));
    await oldDone;
  });
  expect(result.current.loading).toBe(true);
  expect(result.current.items.tasks).toEqual([]);
  await act(async () => {
    newPrimary.resolve(response(200, items(222)));
    await newDone;
  });
  expect(result.current.items).toEqual(items(222));
  expect(result.current.loading).toBe(false);
  await act(async () => {
    await result.current.load(1);
  });
  expect(authFetch).toHaveBeenCalledTimes(2);
});

test('server outage caches history fallback; cached failure does not duplicate history requests', async () => {
  (authFetch as jest.Mock).mockResolvedValue(response(503));
  const fallback = jest.fn().mockResolvedValueOnce(items(123)).mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const { result, rerender } = renderHook(({ product }) => useConversationSharedItems(product, 1, fallback), {
    initialProps: { product: 1 },
  });
  await act(async () => {
    await result.current.load(1);
  });
  expect(result.current.items).toEqual(items(123));
  await act(async () => {
    await result.current.load(1);
  });
  expect(fallback).toHaveBeenCalledTimes(2);
  expect(authFetch).toHaveBeenCalledTimes(1);
  expect(result.current.items.tasks).toEqual([]);
  rerender({ product: 2 });
  (authFetch as jest.Mock).mockResolvedValue(response(200, items(456)));
  await act(async () => {
    await result.current.load(1);
  });
  expect(authFetch).toHaveBeenCalledTimes(2);
  expect(result.current.items).toEqual(items(456));
});

test('network failure retains history fallback with cancellation signal', async () => {
  (authFetch as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'));
  const fallback = jest.fn().mockResolvedValue(items(123));
  const { result } = renderHook(() => useConversationSharedItems(1, 1, fallback));
  await act(async () => {
    await result.current.load(1);
  });
  expect(fallback.mock.calls[0][1]).toBeInstanceOf(AbortSignal);
  expect(result.current.items).toEqual(items(123));
});

test('concurrent refresh/reconnect callers share one primary request and history traversal, then allow an explicit reload', async () => {
  const primary = deferred(),
    history = deferred();
  (authFetch as jest.Mock).mockReturnValueOnce(primary.promise).mockResolvedValue(response(200, items(456)));
  const fallback = jest.fn().mockReturnValue(history.promise);
  const { result } = renderHook(() => useConversationSharedItems(1, 1, fallback));
  let a!: Promise<any>, b!: Promise<any>, c!: Promise<any>;
  act(() => {
    a = result.current.load(1);
    b = result.current.load(1);
  });
  expect(a).toBe(b);
  expect(authFetch).toHaveBeenCalledTimes(1);
  await act(async () => {
    primary.resolve(response(503));
    await Promise.resolve();
  });
  act(() => {
    c = result.current.load(1);
  });
  expect(c).toBe(a);
  expect(fallback).toHaveBeenCalledTimes(1);
  await act(async () => {
    history.resolve(items(123));
    await Promise.all([a, b, c]);
  });
  expect(result.current.items).toEqual(items(123));
  const now = jest.spyOn(Date, 'now').mockReturnValue(Date.now() + 31_000);
  try {
    await act(async () => {
      await result.current.load(1);
    });
    expect(authFetch).toHaveBeenCalledTimes(2);
    expect(result.current.items).toEqual(items(456));
  } finally {
    now.mockRestore();
  }
});

test('transport AbortError is silent and does not start history fallback', async () => {
  (authFetch as jest.Mock).mockRejectedValue(new DOMException('cancelled', 'AbortError'));
  const fallback = jest.fn();
  const { result } = renderHook(() => useConversationSharedItems(1, 1, fallback));
  await act(async () => {
    await result.current.load(1);
  });
  expect(fallback).not.toHaveBeenCalled();
  expect(result.current.loading).toBe(false);
});

test('session reset never shares an old pending promise or endpoint health hint', async () => {
  const old = deferred();
  (authFetch as jest.Mock).mockReturnValueOnce(old.promise).mockResolvedValue(response(200, items(456)));
  const fallback = jest.fn();
  const { result } = renderHook(() => useConversationSharedItems(1, 1, fallback));
  let first!: Promise<any>;
  act(() => {
    first = result.current.load(1);
  });
  act(() => resetSessionScope());
  await act(async () => {
    await result.current.load(1);
  });
  await act(async () => {
    old.resolve(response(503));
    await first;
  });
  expect(authFetch).toHaveBeenCalledTimes(2);
  expect(fallback).not.toHaveBeenCalled();
  expect(result.current.items).toEqual(items(456));
});

test('account switch fences stale callers and does not cancel the new account request', async () => {
  const old = deferred(),
    current = deferred();
  (authFetch as jest.Mock).mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise);
  const fallback = jest.fn();
  const { result, rerender } = renderHook(() => useConversationSharedItems(1, 1, fallback));
  const oldLoad = result.current.load;
  let a!: Promise<any>, b!: Promise<any>;
  act(() => {
    a = oldLoad(1);
  });
  mockAccountId = 2;
  rerender();
  act(() => {
    b = result.current.load(1);
  });
  const currentSignal = (authFetch as jest.Mock).mock.calls[1][1].signal;
  await act(async () => {
    await oldLoad(1);
    await result.current.load(999);
  });
  expect(currentSignal.aborted).toBe(false);
  expect(authFetch).toHaveBeenCalledTimes(2);
  await act(async () => {
    current.resolve(response(200, items(456)));
    await b;
    old.resolve(response(503));
    await a;
  });
  expect(fallback).not.toHaveBeenCalled();
  expect(result.current.items).toEqual(items(456));
});

test('failed hydration does not publish partial results and exposes an explicit retryable error', async () => {
  (authFetch as jest.Mock).mockResolvedValue(response(503));
  const failure = new ApiError(503);
  const fallback = jest.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce(items(456));
  const { result } = renderHook(() => useConversationSharedItems(1, 1, fallback));
  await act(async () => {
    await result.current.load(1);
  });
  expect(result.current.items).toEqual({ tasks: [], tickets: [] });
  expect(result.current.error).toBe(failure);
  await act(async () => {
    await result.current.load(1);
  });
  expect(result.current.items).toEqual(items(456));
  expect(result.current.error).toBeNull();
});

test('a permission revision clears the current view and ignores a late authorized response', async () => {
  const old = deferred();
  (authFetch as jest.Mock).mockReturnValueOnce(old.promise).mockResolvedValue(response(403));
  const fallback = jest.fn();
  const { result, rerender } = renderHook(({ revision }) => useConversationSharedItems(1, 1, fallback, revision), {
    initialProps: { revision: 'before' },
  });
  let pending!: Promise<unknown>;
  act(() => {
    pending = result.current.load(1);
  });
  rerender({ revision: 'after' });
  await act(async () => {
    await result.current.load(1);
  });
  await act(async () => {
    old.resolve(response(200, items(123)));
    await pending;
  });
  expect(result.current.items).toEqual({ tasks: [], tickets: [] });
  expect(fallback).not.toHaveBeenCalled();
});
