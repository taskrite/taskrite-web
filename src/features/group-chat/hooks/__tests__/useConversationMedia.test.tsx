import { act, renderHook } from '@testing-library/react';
import { useConversationMedia } from '../useConversationMedia';
import { authFetch } from '@/lib/api/apiClient';
import { resetSessionScope } from '@/lib/auth/sessionScope';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1 } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentProductId: 1, currentAccountId: 1 }) }));
function deferred() {
  let resolve!: (v: any) => void;
  const promise = new Promise<any>(r => {
    resolve = r;
  });
  return { promise, resolve };
}
const media = (id: number) => ({ ok: true, json: async () => [{ id, originalName: 'media' }] });
beforeEach(() => {
  (authFetch as jest.Mock).mockReset();
});
test.each(['conversation', 'product', 'session', 'unmount'])(
  '%s change fences a response even when transport ignores abort',
  async change => {
    const old = deferred();
    (authFetch as jest.Mock).mockReturnValue(old.promise);
    const { result, rerender, unmount } = renderHook(({ product, group }) => useConversationMedia(product, group), {
      initialProps: { product: 1, group: 1 },
    });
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
      old.resolve(media(111));
      await done;
    });
    if (change !== 'unmount') expect(result.current.files).toEqual([]);
  },
);
test('old failure cannot clear new media and only matching conversation is loaded', async () => {
  const old = deferred();
  (authFetch as jest.Mock).mockReturnValueOnce(old.promise).mockResolvedValue(media(222));
  const { result, rerender } = renderHook(({ group }) => useConversationMedia(1, group), {
    initialProps: { group: 1 },
  });
  let done!: Promise<any>;
  act(() => {
    done = result.current.load(1);
  });
  rerender({ group: 2 });
  await act(async () => {
    await result.current.load(2);
  });
  expect(result.current.files[0].id).toBe(222);
  await act(async () => {
    old.resolve({ ok: false, status: 403, json: async () => ({}) });
    await done;
  });
  expect(result.current.files[0].id).toBe(222);
  await act(async () => {
    await result.current.load(1);
  });
  expect(authFetch).toHaveBeenCalledTimes(2);
});
