jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
import React from 'react';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import { MessageProvider, useMessage } from '../MessageContext';
import { authFetch } from '@/lib/api/apiClient';
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 } }) }));
const mockToast = jest.fn();
const handlers = new Map<string, Function>();
const mockConnection = {
  on: jest.fn((name, fn) => {
    handlers.set(name, fn);
  }),
  off: jest.fn((name, fn) => {
    if (handlers.get(name) === fn) handlers.delete(name);
  }),
};
let mockConnected = false;
jest.mock('@/context/ChatHubContext', () => ({
  useChatHub: () => ({ connection: mockConnection, isConnected: mockConnected }),
}));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: mockToast }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const mock = authFetch as jest.Mock;
let rows: any[], count: number;
const ok = (body: any) => ({ ok: true, json: async () => body });
function Probe() {
  const c = useMessage();
  return (
    <>
      <output data-testid="state">
        {JSON.stringify({
          ids: c.messages.map(m => m.id),
          count: c.unreadCount,
          read: c.messages[0]?.read,
          status: c.loadState,
          error: c.mutationError,
        })}
      </output>
      <button onClick={() => void c.markAsRead(1)}>read</button>
      <button onClick={() => void c.markAllAsRead()}>all</button>
      <button onClick={() => void c.deleteMessage(1)}>delete</button>
      <button onClick={() => void c.fetchMessages()}>retry</button>
    </>
  );
}
beforeEach(() => {
  mockConnection.on.mockImplementation((name, fn) => {
    handlers.set(name, fn);
  });
  mockConnection.off.mockImplementation((name, fn) => {
    if (handlers.get(name) === fn) handlers.delete(name);
  });
  rows = [{ id: 1, title: 'Assigned', content: 'Task', isRead: false, timestamp: '2026-10-22' }];
  count = 1;
  handlers.clear();
  mockToast.mockClear();
  mockConnected = false;
  mock.mockReset().mockImplementation(async (url: string) => ok(url.includes('unread-count') ? { count } : rows));
});
it('deduplicates repeated persisted events without merging distinct IDs or repeating toasts', async () => {
  const r = render(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"ids":[1]'));
  act(() => {
    const fn = handlers.get('ReceiveNotification')!;
    fn({ id: 1, title: 'Assigned', content: 'Task' });
    fn({ id: 2, title: 'Mention', content: 'same' });
    fn({ id: 2, title: 'Mention', content: 'same' });
    fn({ id: 3, title: 'Mention', content: 'same' });
  });
  expect(screen.getByTestId('state')).toHaveTextContent('"ids":[3,2,1]');
  expect(screen.getByTestId('state')).toHaveTextContent('"count":3');
  expect(mockToast).toHaveBeenCalledTimes(2);
  r.unmount();
  expect(handlers.has('ReceiveNotification')).toBe(false);
});

it('support invalidation clears both old detail and unread count before a failed authorization refresh', async () => {
  render(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"ids":[1]'));
  const releases: ((value: any) => void)[] = [];
  mock.mockImplementation(
    () =>
      new Promise(resolve => {
        releases.push(resolve);
      }),
  );
  act(() => handlers.get('SupportNotificationsChanged')!({}));
  expect(screen.getByTestId('state')).toHaveTextContent('"ids":[]');
  expect(screen.getByTestId('state')).toHaveTextContent('"count":0');
  await waitFor(() => expect(releases).toHaveLength(2));
  await act(async () => releases.forEach(release => release({ ok: false, status: 403 })));
  expect(screen.getByTestId('state')).toHaveTextContent('"status":"error"');
  expect(screen.getByTestId('state')).toHaveTextContent('"ids":[]');
  expect(mockToast).not.toHaveBeenCalled();
});

it('coalesces a burst of opaque support invalidations into one authorized list/count read', async () => {
  render(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"status":"ready"'));
  mock.mockClear();
  act(() => {
    for (let index = 0; index < 10; index++) handlers.get('SupportNotificationsChanged')!({});
  });
  expect(screen.getByTestId('state')).toHaveTextContent('"ids":[]');
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"status":"ready"'));
  expect(mock).toHaveBeenCalledTimes(2);
  expect(mockToast).not.toHaveBeenCalled();
  console.log('SUPPORT_NOTIFICATION_READS', JSON.stringify({ invalidations: 10, httpReads: mock.mock.calls.length }));
});
it('read and delete failures preserve the row and count; repeated clicks send one mutation', async () => {
  let resolve!: (value: any) => void;
  render(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"ids":[1]'));
  mock.mockImplementation((url: string, options: any) =>
    options?.method
      ? new Promise(r => {
          resolve = r;
        })
      : Promise.resolve(ok(rows)),
  );
  fireEvent.click(screen.getByText('read'));
  fireEvent.click(screen.getByText('read'));
  expect(mock.mock.calls.filter(c => c[1]?.method === 'PUT')).toHaveLength(1);
  await act(async () => {
    resolve({ ok: false, status: 503 });
  });
  expect(screen.getByTestId('state')).toHaveTextContent('"read":false');
  expect(screen.getByTestId('state')).toHaveTextContent('"count":1');
  expect(screen.getByTestId('state')).toHaveTextContent('"error":true');
  mock.mockResolvedValue(ok({}));
  fireEvent.click(screen.getByText('read'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"read":true'));
  expect(screen.getByTestId('state')).toHaveTextContent('"count":0');
});
it('failed GET preserves the verified list, does not implicitly retry and explicit Retry recovers', async () => {
  render(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"status":"ready"'));
  mock.mockResolvedValue({ ok: false, status: 503 });
  fireEvent.click(screen.getByText('retry'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"status":"error"'));
  expect(screen.getByTestId('state')).toHaveTextContent('"ids":[1]');
  expect(mock).toHaveBeenCalledTimes(4);
  mock.mockImplementation(async (url: string) => ok(url.includes('unread-count') ? { count: 0 } : []));
  fireEvent.click(screen.getByText('retry'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"status":"ready"'));
  expect(mock).toHaveBeenCalledTimes(6);
});
it('reconciles rows after reconnect without replaying received notifications as toasts', async () => {
  const r = render(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"ids":[1]'));
  rows.push({ ...rows[0], id: 2 });
  count = 2;
  mockConnected = true;
  r.rerender(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"ids":[1,2]'));
  expect(mockToast).not.toHaveBeenCalled();
});
it('reconciles same-user cross-tab changes and closes its channel on unmount', async () => {
  const original = global.BroadcastChannel;
  const channels: any[] = [];
  class Channel {
    onmessage: any;
    postMessage = jest.fn();
    close = jest.fn();
    constructor() {
      channels.push(this);
    }
  }
  global.BroadcastChannel = Channel as any;
  try {
    const r = render(
      <MessageProvider>
        <Probe />
      </MessageProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"count":1'));
    rows[0].isRead = true;
    count = 0;
    act(() => channels[0].onmessage({ data: { type: 'taskrite:notification-sync', userId: 8 } }));
    expect(mock).toHaveBeenCalledTimes(2);
    act(() => channels[0].onmessage({ data: { type: 'taskrite:notification-sync', userId: 7 } }));
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"count":0'));
    expect(mockToast).not.toHaveBeenCalled();
    r.unmount();
    expect(channels[0].close).toHaveBeenCalledTimes(1);
  } finally {
    global.BroadcastChannel = original;
  }
});
it('bulk read and delete keep the unread total accurate and never delete on failure', async () => {
  render(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"count":1'));
  mock.mockResolvedValueOnce({ ok: false, status: 503 });
  fireEvent.click(screen.getByText('delete'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"error":true'));
  expect(screen.getByTestId('state')).toHaveTextContent('"ids":[1]');
  mock.mockResolvedValue(ok({}));
  fireEvent.click(screen.getByText('all'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"count":0'));
  fireEvent.click(screen.getByText('delete'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"ids":[]'));
  expect(screen.getByTestId('state')).toHaveTextContent('"count":0');
});
it('does not mark a new realtime event read when it races with bulk read', async () => {
  let finish!: (value: any) => void;
  render(
    <MessageProvider>
      <Probe />
    </MessageProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"count":1'));
  mock.mockImplementation((url: string, options: any) =>
    options?.method
      ? new Promise(r => {
          finish = r;
        })
      : Promise.resolve(ok(url.includes('unread-count') ? { count } : rows)),
  );
  fireEvent.click(screen.getByText('all'));
  rows = [
    { ...rows[0], isRead: true },
    { ...rows[0], id: 2, isRead: false },
  ];
  count = 1;
  act(() => handlers.get('ReceiveNotification')!({ id: 2, title: 'New mention', content: 'Arrived after bulk read' }));
  await act(async () => {
    finish(ok({}));
  });
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"count":1'));
  expect(screen.getByTestId('state')).toHaveTextContent('"ids":[1,2]');
});

it.each([503, 403, 'network'])(
  'read failure %s preserves count and unread state until successful retry',
  async status => {
    render(
      <MessageProvider>
        <Probe />
      </MessageProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"count":1'));
    if (status === 'network') mock.mockRejectedValueOnce(new Error('offline'));
    else mock.mockResolvedValueOnce({ ok: false, status });
    fireEvent.click(screen.getByText('read'));
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"error":true'));
    expect(screen.getByTestId('state')).toHaveTextContent('"count":1');
    mock.mockResolvedValueOnce(ok({}));
    fireEvent.click(screen.getByText('read'));
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"count":0'));
  },
);
