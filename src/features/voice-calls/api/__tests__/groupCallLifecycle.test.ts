import { createGroupCallLifecycle } from '../groupCallLifecycle';
import { getAccessToken } from '@/lib/api/apiClient';

jest.mock('@/config/apiConfig', () => ({ API_BASE_URL: 'http://127.0.0.1:1' }));
jest.mock('@/lib/api/apiClient', () => ({ getAccessToken: jest.fn() }));
const key = 'taskrite:group-call-cleanup:1:20:10';
const flush = async () => {
  for (let i = 0; i < 15; i++) await Promise.resolve();
};
beforeEach(() => {
  sessionStorage.clear();
  (getAccessToken as jest.Mock).mockReturnValue('synthetic-auth-token');
  global.fetch = jest.fn(async () => ({ ok: true })) as jest.Mock;
});

test('pagehide uses authenticated keepalive and targets only the old connection and membership', async () => {
  const lifecycle = createGroupCallLifecycle(1, 20, 10, () => 'old-connection');
  lifecycle.remember('call', 'old-join');
  lifecycle.release();
  await flush();
  expect(fetch).toHaveBeenCalledWith(
    'http://127.0.0.1:1/api/calls/call/leave',
    expect.objectContaining({
      method: 'POST',
      keepalive: true,
      credentials: 'omit',
      cache: 'no-store',
      headers: { Authorization: 'Bearer synthetic-auth-token', 'Content-Type': 'application/json' },
      body: JSON.stringify({ connectionId: 'old-connection', joinId: 'old-join' }),
    }),
  );
  expect(sessionStorage.getItem(key)).toBeNull();
});

test('a new page retries an interrupted leave before allowing its next join', async () => {
  (fetch as jest.Mock).mockRejectedValueOnce(new Error('page unloaded'));
  const oldPage = createGroupCallLifecycle(1, 20, 10, () => 'old-connection');
  oldPage.remember('call', 'old-join');
  oldPage.release();
  await flush();
  expect(JSON.parse(sessionStorage.getItem(key)!)).toEqual({
    callId: 'call',
    connectionId: 'old-connection',
    joinId: 'old-join',
    pending: true,
  });
  const newPage = createGroupCallLifecycle(1, 20, 10, () => 'new-connection');
  await newPage.recover();
  expect(fetch).toHaveBeenLastCalledWith(
    expect.any(String),
    expect.objectContaining({
      keepalive: false,
      body: JSON.stringify({ connectionId: 'old-connection', joinId: 'old-join' }),
    }),
  );
  expect(sessionStorage.getItem(key)).toBeNull();
});

test('a duplicated tab cannot release a still-active original page', async () => {
  createGroupCallLifecycle(1, 20, 10, () => 'original').remember('call', 'live-join');
  const duplicatedTab = createGroupCallLifecycle(1, 20, 10, () => 'duplicate');
  await duplicatedTab.recover();
  expect(fetch).not.toHaveBeenCalled();
});

test('a delayed old leave response cannot erase a newer membership ticket', async () => {
  let resolve!: (value: { ok: boolean }) => void;
  (fetch as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(r => {
        resolve = r;
      }),
  );
  const lifecycle = createGroupCallLifecycle(1, 20, 10, () => 'connection');
  lifecycle.remember('call', 'old-join');
  lifecycle.release();
  lifecycle.remember('call', 'new-join');
  resolve({ ok: true });
  await flush();
  expect(JSON.parse(sessionStorage.getItem(key)!).joinId).toBe('new-join');
});

test('cleanup is scoped to the authenticated user and workspace and never persists ownership secrets', async () => {
  (fetch as jest.Mock).mockRejectedValueOnce(new Error('unavailable'));
  const lifecycle = createGroupCallLifecycle(1, 20, 10, () => 'connection');
  lifecycle.remember('call', 'join');
  lifecycle.release();
  await flush();
  await createGroupCallLifecycle(2, 20, 10, () => 'other').recover();
  await createGroupCallLifecycle(1, 20, 11, () => 'other').recover();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(sessionStorage.getItem(key)).not.toMatch(/synthetic-auth-token|ownerToken|credential/);
  (getAccessToken as jest.Mock).mockReturnValue(null);
  await expect(lifecycle.recover()).rejects.toThrow('Authenticated cleanup required');
  expect(fetch).toHaveBeenCalledTimes(1);
});
