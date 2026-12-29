import {
  authFetch,
  clearTokenData,
  getAccessToken,
  refreshAccessToken,
  saveAccessToken,
  getLastRefreshFailureReason,
  getSessionProfile,
} from '../apiClient';
import API_URLS from '@/config/apiConfig';
import { setApiAccountScope, getApiAccountScope } from '../../auth/accountScope';
import { queryClient } from '../../query/queryClient';

jest.mock('../../auth/authSync', () => ({
  nextSessionVersion: () => 1,
  publishAuthSyncEvent: jest.fn(),
  subscribeToAuthSyncEvents: () => () => {},
}));
jest.mock('../../diagnostics/navigationDiagnostics', () => ({ recordNavigationLifecycle: jest.fn() }));
function token(subject: string) {
  return `e30.${btoa(JSON.stringify({ nameid: subject, exp: Math.floor(Date.now() / 1000) + 3600 }))}.test`;
}
beforeEach(() => {
  clearTokenData();
  global.fetch = jest.fn();
});

test('concurrent refreshes share one request', async () => {
  const value = token('1');
  (fetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => ({ accessToken: value }) });
  expect(await Promise.all(Array.from({ length: 10 }, () => refreshAccessToken()))).toEqual(Array(10).fill(value));
  expect(fetch).toHaveBeenCalledTimes(1);
});
test('late refresh cannot restore a logged-out session', async () => {
  let resolve!: (v: unknown) => void;
  (fetch as jest.Mock).mockReturnValue(
    new Promise(r => {
      resolve = r;
    }),
  );
  const pending = refreshAccessToken();
  clearTokenData();
  resolve({ ok: true, json: async () => ({ accessToken: token('1') }) });
  expect(await pending).toBeNull();
  expect(getAccessToken()).toBeNull();
});
test('session end and identity changes clear cached data', () => {
  saveAccessToken(token('1'));
  queryClient.setQueryData(['task', 1], 'private data');
  saveAccessToken(token('2'));
  expect(queryClient.getQueryData(['task', 1])).toBeUndefined();
  queryClient.setQueryData(['task', 2], 'other data');
  clearTokenData();
  expect(queryClient.getQueryData(['task', 2])).toBeUndefined();
});
test('network/server failure is not a terminal refresh rejection', async () => {
  (fetch as jest.Mock).mockResolvedValue({ ok: false, status: 503 });
  expect(await refreshAccessToken()).toBeNull();
  expect(getLastRefreshFailureReason()).toBe('transient');
  (fetch as jest.Mock).mockResolvedValue({ ok: false, status: 401 });
  expect(await refreshAccessToken()).toBeNull();
  expect(getLastRefreshFailureReason()).toBe('terminal');
});
test('a refresh without a session cookie (400) means the session is over', async () => {
  (fetch as jest.Mock).mockResolvedValue({ ok: false, status: 400 });
  expect(await refreshAccessToken()).toBeNull();
  expect(getLastRefreshFailureReason()).toBe('terminal');
  (fetch as jest.Mock).mockRejectedValue(new TypeError('Failed to fetch'));
  expect(await refreshAccessToken()).toBeNull();
  expect(getLastRefreshFailureReason()).toBe('transient');
});
test('name and email of the refresh answer stay with the session of that person only', async () => {
  (fetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => ({ accessToken: token('1'), name: 'Ada', email: 'ada@example.test' }),
  });
  await refreshAccessToken();
  saveAccessToken(token('1'));
  expect(getSessionProfile()).toEqual({ name: 'Ada', email: 'ada@example.test' });
  saveAccessToken(token('2'));
  expect(getSessionProfile().email).toBeUndefined();
});
test('billing sends selected account context and logout clears it', async () => {
  saveAccessToken(token('1'));
  setApiAccountScope(20);
  (fetch as jest.Mock).mockResolvedValue({ ok: true, status: 200 });
  await authFetch(API_URLS.billingChangePlan, { method: 'POST' });
  const options = (fetch as jest.Mock).mock.calls[0][1];
  expect(new Headers(options.headers).get('X-TaskRite-Account-Id')).toBe('20');
  clearTokenData();
  expect(getApiAccountScope()).toBeNull();
});

test('product creation carries selected company without changing product reads', async () => {
  saveAccessToken(token('1'));
  setApiAccountScope(20);
  (fetch as jest.Mock).mockImplementation(async () => new Response('{}', { status: 200 }));
  await authFetch(API_URLS.productCreate, { method: 'POST', body: JSON.stringify({ name: 'B product' }) });
  expect(new Headers((fetch as jest.Mock).mock.calls[0][1].headers).get('X-TaskRite-Account-Id')).toBe('20');
  await authFetch(API_URLS.products);
  expect(new Headers((fetch as jest.Mock).mock.calls[1][1].headers).has('X-TaskRite-Account-Id')).toBe(false);
});

test('a late authenticated retry cannot return data into another identity', async () => {
  saveAccessToken(token('1'));
  let finishRetry!: (response: unknown) => void;
  let markStarted!: () => void;
  const started = new Promise<void>(resolve => {
    markStarted = resolve;
  });
  (fetch as jest.Mock)
    .mockResolvedValueOnce({ ok: false, status: 401 })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ accessToken: token('1') }) })
    .mockImplementationOnce(() => {
      markStarted();
      return new Promise(resolve => {
        finishRetry = resolve;
      });
    });
  const pending = authFetch(API_URLS.billingChangePlan, { method: 'POST' });
  const rejection = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  await started;
  saveAccessToken(token('2'));
  finishRetry({ ok: true, status: 200 });
  await rejection;
});

test('account changes clear cache and reject late responses from the previous account', async () => {
  saveAccessToken(token('1'));
  setApiAccountScope(10);
  queryClient.setQueryData(['billing'], 'account 10');
  let complete!: (response: unknown) => void;
  (fetch as jest.Mock).mockImplementationOnce(
    () =>
      new Promise(resolve => {
        complete = resolve;
      }),
  );
  const pending = authFetch(API_URLS.billingChangePlan, { method: 'POST' });
  const rejection = expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  setApiAccountScope(20);
  expect(queryClient.getQueryData(['billing'])).toBeUndefined();
  complete({ ok: true, status: 200 });
  await rejection;
});
