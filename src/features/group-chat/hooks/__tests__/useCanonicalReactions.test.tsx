import { act, renderHook } from '@testing-library/react';
import { useCanonicalReactions } from '../useCanonicalReactions';
import { authFetch } from '@/lib/api/apiClient';
import type { ChatMessage } from '../../types';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const message = { id: '7', groupId: 1, reactions: [] } as unknown as ChatMessage;
const flush = async () => {
  await act(async () => {
    jest.advanceTimersByTime(150);
    await Promise.resolve();
    await Promise.resolve();
  });
};
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  (authFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => [] });
});
afterEach(() => jest.useRealTimers());
test('loaded snapshot normalizes canonical users and derives own membership', async () => {
  const update = jest.fn();
  (authFetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => [{ emoji: 'like', users: [{ username: 'alice' }, { username: 'alice' }, { username: 'bob' }] }],
  });
  const { result, unmount } = renderHook(() =>
    useCanonicalReactions({
      scope: 'a:p',
      identity: 'group:1',
      connected: true,
      username: 'alice',
      messages: [message],
      update,
      denied: jest.fn(),
    }),
  );
  act(() => result.current.invalidate('7'));
  await flush();
  expect(authFetch).toHaveBeenCalledTimes(1);
  const next = update.mock.calls[0][1]([message]);
  expect(next[0].reactions).toEqual([{ emoji: 'like', users: ['alice', 'bob'], count: 2, hasReacted: true }]);
  unmount();
});
test('unknown events do not fetch arbitrary message ids', async () => {
  const { result, unmount } = renderHook(() =>
    useCanonicalReactions({
      scope: 'a:p',
      identity: 'group:1',
      connected: true,
      username: 'alice',
      messages: [message],
      update: jest.fn(),
      denied: jest.fn(),
    }),
  );
  act(() => {
    result.current.invalidate('999');
    result.current.invalidate('../secret');
  });
  await flush();
  expect(authFetch).not.toHaveBeenCalled();
  unmount();
});
test('switching conversation aborts requests and does not apply old responses', async () => {
  let finish!: (value: unknown) => void;
  let signal!: AbortSignal;
  const update = jest.fn();
  (authFetch as jest.Mock).mockImplementation((_url, options) => {
    signal = options.signal;
    return new Promise(resolve => {
      finish = resolve;
    });
  });
  const { result, rerender, unmount } = renderHook(
    ({ identity }) =>
      useCanonicalReactions({
        scope: 'a:p',
        identity,
        connected: true,
        username: 'alice',
        messages: [message],
        update,
        denied: jest.fn(),
      }),
    { initialProps: { identity: 'group:1' } },
  );
  act(() => result.current.invalidate('7'));
  await flush();
  rerender({ identity: 'group:2' });
  expect(signal.aborted).toBe(true);
  await act(async () => {
    finish({ ok: true, json: async () => [] });
  });
  expect(update).not.toHaveBeenCalled();
  unmount();
});
test('reconnect refreshes previously loaded canonical ids', async () => {
  const { rerender, unmount } = renderHook(
    ({ connected }) =>
      useCanonicalReactions({
        scope: 'a:p',
        identity: 'group:1',
        connected,
        username: 'alice',
        messages: [message],
        update: jest.fn(),
        denied: jest.fn(),
      }),
    { initialProps: { connected: true } },
  );
  await flush();
  expect(authFetch).not.toHaveBeenCalled();
  rerender({ connected: false });
  rerender({ connected: true });
  await flush();
  expect(authFetch).toHaveBeenCalledTimes(1);
  unmount();
});
test('an event while a page loads triggers canonical reconciliation after that page arrives', async () => {
  const { result, rerender, unmount } = renderHook(
    ({ messages }) =>
      useCanonicalReactions({
        scope: 'a:p',
        identity: 'group:1',
        connected: true,
        username: 'alice',
        messages,
        update: jest.fn(),
        denied: jest.fn(),
      }),
    { initialProps: { messages: [] as ChatMessage[] } },
  );
  const read = result.current.checkpoint();
  act(() => result.current.invalidate('7'));
  rerender({ messages: [message] });
  act(() => result.current.snapshotLoaded(read, [message]));
  await flush();
  expect(authFetch).toHaveBeenCalledTimes(1);
  unmount();
});
