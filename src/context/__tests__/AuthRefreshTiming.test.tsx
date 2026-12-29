import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { AuthProvider, useAuth } from '../AuthContext';
import { clearTokenData, getAccessToken, saveAccessToken } from '@/lib/api/apiClient';
import API_URLS from '@/config/apiConfig';
import { publishAuthSyncEvent } from '@/lib/auth/authSync';

const mockSyncListeners = new Set<(event: any) => void>();

jest.mock('@/lib/auth/authSync', () => ({
  nextSessionVersion: () => 1,
  publishAuthSyncEvent: jest.fn(),
  subscribeToAuthSyncEvents: (listener: (event: any) => void) => {
    mockSyncListeners.add(listener);
    return () => mockSyncListeners.delete(listener);
  },
  requestAccessTokenFromOpenTab: jest.fn(async () => null),
}));
const snapshots: Array<{ user: unknown; time: number; status: string }> = [];
function syntheticToken() {
  return `e30.${btoa(JSON.stringify({ nameid: '7', unique_name: 'Synthetic', role: 'admin', exp: Math.floor(Date.now() / 1000) + 900 }))}.synthetic`;
}
function Probe() {
  const { user, authStatus } = useAuth();
  React.useEffect(() => {
    snapshots.push({ user, time: Date.now(), status: authStatus });
  }, [user, authStatus]);
  return (
    <output>
      {authStatus}:{user?.userId}
    </output>
  );
}
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-10-26T12:00:00Z'));
  clearTokenData();
  snapshots.length = 0;
  saveAccessToken(syntheticToken(), { broadcast: false });
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ accessToken: syntheticToken() }) })) as any;
});
afterEach(() => {
  clearTokenData();
  jest.useRealTimers();
});

test('a fifteen-minute token refreshes once at ten virtual minutes and recreates the same user identity', async () => {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
  await act(async () => {});
  const first = snapshots[snapshots.length - 1];
  await act(async () => {
    jest.advanceTimersByTime(10 * 60 * 1000 - 1);
  });
  expect(fetch).not.toHaveBeenCalled();
  await act(async () => {
    jest.advanceTimersByTime(1);
  });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    API_URLS.authRefreshToken,
    expect.objectContaining({ method: 'POST', credentials: 'include' }),
  );
  const last = snapshots[snapshots.length - 1];
  expect(last.time - first.time).toBe(600000);
  expect(last.user).not.toBe(first.user);
  expect(last.user).toEqual(first.user);
  expect(screen.getByText('authenticated:7')).toBeInTheDocument();
  console.log(
    'TR_PERF_AUTH_TIMER',
    JSON.stringify({
      virtualIdleMs: 600000,
      tokenRefreshCalls: 1,
      identityChanged: false,
      userReferenceChanged: true,
      evidence: 'jsdom; actual AuthProvider/apiClient refresh; mocked network and cross-tab channel; no browser timing',
    }),
  );
});

test('identical cross-tab token replies retain user identity, but a new token, profile change and logout still propagate', async () => {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
  await act(async () => {});
  const before = snapshots.length;
  const token = syntheticToken();
  const user = snapshots[before - 1].user;
  const send = (event: any) => mockSyncListeners.forEach(listener => listener(event));
  await act(async () => {
    for (let i = 0; i < 10; i++) send({ type: 'ACCESS_TOKEN_UPDATED', accessToken: token, sourceTabId: 'other' });
  });
  expect(snapshots.length).toBe(before);
  expect(snapshots[before - 1].user).toBe(user);
  await act(async () => {
    send({ type: 'USER_UPDATED', accessToken: token, user: { name: 'Updated profile' }, sourceTabId: 'other' });
  });
  expect(snapshots[snapshots.length - 1].user).not.toBe(user);
  await act(async () => {
    jest.advanceTimersByTime(1000);
    send({ type: 'ACCESS_TOKEN_UPDATED', accessToken: syntheticToken(), sourceTabId: 'other' });
  });
  expect(snapshots[snapshots.length - 1].user).not.toBe(user);
  await act(async () => {
    send({ type: 'SESSION_EXPIRED', sourceTabId: 'other' });
  });
  expect(screen.getByText('unauthenticated:')).toBeInTheDocument();
});

test('an expired idle token with a rejected refresh still expires the real auth session', async () => {
  global.fetch = jest.fn(async () => ({ ok: false, status: 401 })) as any;
  function RefreshAction() {
    const { refreshAccessToken } = useAuth();
    return <button onClick={() => void refreshAccessToken()}>Resume session</button>;
  }
  render(
    <AuthProvider>
      <Probe />
      <RefreshAction />
    </AuthProvider>,
  );
  await act(async () => {});
  expect(screen.getByText('authenticated:7')).toBeInTheDocument();
  await act(async () => {
    jest.advanceTimersByTime(16 * 60 * 1000);
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Resume session' }));
  });
  expect(fetch).toHaveBeenCalledWith(API_URLS.authRefreshToken, expect.objectContaining({ credentials: 'include' }));
  expect(screen.getByText('unauthenticated:')).toBeInTheDocument();
});

test('real logout still calls the server, clears the session and permits a new authenticated login', async () => {
  function SessionActions() {
    const { logout, loginWithSession } = useAuth();
    return (
      <>
        <button onClick={() => void logout()}>Logout</button>
        <button onClick={() => loginWithSession({ accessToken: syntheticToken() })}>Accept new login</button>
      </>
    );
  }
  render(
    <AuthProvider>
      <Probe />
      <SessionActions />
    </AuthProvider>,
  );
  await act(async () => {});
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Logout' }));
  });
  expect(fetch).toHaveBeenCalledWith(
    API_URLS.authLogout,
    expect.objectContaining({ method: 'POST', credentials: 'include' }),
  );
  expect(screen.getByText('unauthenticated:')).toBeInTheDocument();
  await act(async () => {
    jest.advanceTimersByTime(2 * 60 * 60 * 1000);
  });
  expect(screen.getByText('unauthenticated:')).toBeInTheDocument();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Accept new login' }));
  });
  expect(screen.getByText('authenticated:7')).toBeInTheDocument();
});

describe('when the refresh request fails for a while', () => {
  const wait = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });
  const renderSession = async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
    await act(async () => {});
  };

  test('the session outlives the token and is renewed once the network is back', async () => {
    const online = global.fetch;
    global.fetch = jest.fn(async () => Promise.reject(new TypeError('Failed to fetch'))) as any;
    await renderSession();
    for (let minute = 0; minute < 17; minute++) await wait(60 * 1000);
    expect(screen.getByText('authenticated:7')).toBeInTheDocument();
    expect(publishAuthSyncEvent).not.toHaveBeenCalledWith('SESSION_EXPIRED');

    global.fetch = online;
    await wait(60 * 1000);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(getAccessToken()).not.toBeNull();
    expect(screen.getByText('authenticated:7')).toBeInTheDocument();
  });

  test('a failed early refresh is tried again before the token expires, less and less often', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 503 })) as any;
    await renderSession();
    await wait(10 * 60 * 1000);
    expect(fetch).toHaveBeenCalledTimes(1);
    await wait(5 * 1000);
    expect(fetch).toHaveBeenCalledTimes(2);
    await wait(5 * 1000);
    expect(fetch).toHaveBeenCalledTimes(2);
    await wait(5 * 1000);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  test('a rejected session ends when its token expires', async () => {
    global.fetch = jest.fn(async () => ({ ok: false, status: 401 })) as any;
    await renderSession();
    for (let minute = 0; minute < 17; minute++) await wait(60 * 1000);
    expect(screen.getByText('unauthenticated:')).toBeInTheDocument();
    expect(publishAuthSyncEvent).toHaveBeenCalledWith('SESSION_EXPIRED');
  });
});

test('a reload keeps the name and email of the refresh answer, also after the next refresh', async () => {
  clearTokenData();
  global.fetch = jest.fn(async () => ({
    ok: true,
    json: async () => ({ accessToken: syntheticToken(), name: 'Ada', email: 'ada@example.test' }),
  })) as any;
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  );
  await act(async () => {});
  expect(snapshots[snapshots.length - 1].user).toMatchObject({ name: 'Ada', email: 'ada@example.test' });
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ accessToken: syntheticToken() }) })) as any;
  await act(async () => {
    jest.advanceTimersByTime(10 * 60 * 1000);
  });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(snapshots[snapshots.length - 1].user).toMatchObject({ name: 'Ada', email: 'ada@example.test' });
});
