import React from 'react';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { ChatHubProvider, useChatHub } from '../ChatHubContext';
import { useTaskRealtimeSync } from '@/features/task-management/hooks/useTaskRealtimeSync';

let mockUserId: number | null = 7;
const mockConnections: any[] = [];
jest.mock('../AuthContext', () => ({ useAuth: () => ({ user: mockUserId === null ? null : { userId: mockUserId } }) }));
jest.mock('@/lib/api/apiClient', () => ({ getAccessToken: () => 'synthetic-token' }));
jest.mock('@microsoft/signalr', () => ({
  LogLevel: { Information: 1 },
  HubConnectionBuilder: class {
    withUrl() {
      return this;
    }
    configureLogging() {
      return this;
    }
    withAutomaticReconnect() {
      return this;
    }
    build() {
      const handlers = new Map<string, Set<Function>>();
      const connection: any = {
        state: 'Disconnected',
        handlers,
        on: jest.fn((name, callback) => {
          if (!handlers.has(name)) handlers.set(name, new Set());
          handlers.get(name)!.add(callback);
        }),
        off: jest.fn((name, callback) => handlers.get(name)?.delete(callback)),
        invoke: jest.fn(async () => {}),
        onreconnecting: (callback: Function) => {
          connection.reconnecting = callback;
        },
        onreconnected: (callback: Function) => {
          connection.reconnected = callback;
        },
        onclose: (callback: Function) => {
          connection.closed = callback;
        },
        start: jest.fn(async () => {
          connection.state = 'Connected';
        }),
        stop: jest.fn(async () => {
          connection.state = 'Disconnected';
          connection.closed();
        }),
      };
      mockConnections.push(connection);
      return connection;
    }
  },
}));

function Status({ id = 'status' }: { id?: string }) {
  const { connection, isConnected } = useChatHub();
  return (
    <span data-testid={id}>
      {isConnected ? 'online' : 'offline'}:{connection ? mockConnections.indexOf(connection) : 'none'}
    </span>
  );
}
const tree = () => (
  <ChatHubProvider>
    <Status />
  </ChatHubProvider>
);
const flush = async () => {
  await act(async () => {});
};
const advance = async (ms: number) => {
  await act(async () => {
    jest.advanceTimersByTime(ms);
  });
};
const close = (connection: any) =>
  act(() => {
    connection.state = 'Disconnected';
    connection.closed();
  });

// Keep React's microtask scheduler real; count application timers, not queued ticks.
beforeEach(() => {
  mockUserId = 7;
  mockConnections.length = 0;
  jest.useFakeTimers('legacy');
});
afterEach(async () => {
  cleanup();
  await flush();
  jest.clearAllTimers();
  jest.useRealTimers();
});

test('terminal close after automatic retry exhaustion restarts once and keeps the connection identity', async () => {
  const invalidated = jest.fn();
  window.addEventListener('taskrite:workspace-authorization-changed', invalidated);
  try {
    render(tree());
    await flush();
    const connection = mockConnections[0];
    act(() => {
      connection.state = 'Reconnecting';
      connection.reconnecting();
    });
    expect(screen.getByTestId('status')).toHaveTextContent('offline:0');
    // SignalR reports terminal closure once its own reconnect policy is exhausted.
    close(connection);
    close(connection);
    close(connection);
    expect(jest.getTimerCount()).toBe(1);
    await advance(1000);
    expect(connection.start).toHaveBeenCalledTimes(2);
    expect(mockConnections).toHaveLength(1);
    expect(screen.getByTestId('status')).toHaveTextContent('online:0');
    expect(invalidated).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    window.removeEventListener('taskrite:workspace-authorization-changed', invalidated);
  }
});

test('failed manual retries back off with one timer and recover without new connections', async () => {
  render(tree());
  await flush();
  const connection = mockConnections[0];
  connection.start.mockRejectedValueOnce(new Error('offline')).mockRejectedValueOnce(new Error('offline'));
  close(connection);
  await advance(1000);
  expect(connection.start).toHaveBeenCalledTimes(2);
  expect(jest.getTimerCount()).toBe(1);
  await advance(1999);
  expect(connection.start).toHaveBeenCalledTimes(2);
  await advance(1);
  expect(connection.start).toHaveBeenCalledTimes(3);
  expect(screen.getByTestId('status')).toHaveTextContent('offline');
  await advance(4000);
  expect(connection.start).toHaveBeenCalledTimes(4);
  expect(mockConnections).toHaveLength(1);
  expect(screen.getByTestId('status')).toHaveTextContent('online');
  expect(jest.getTimerCount()).toBe(0);
});

test('an ongoing automatic reconnect never runs a parallel manual start', async () => {
  render(tree());
  await flush();
  const connection = mockConnections[0];
  act(() => {
    connection.state = 'Reconnecting';
    connection.reconnecting();
  });
  await advance(20000);
  expect(connection.start).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
  act(() => {
    connection.state = 'Connected';
    connection.reconnected();
  });
  expect(screen.getByTestId('status')).toHaveTextContent('online');
});

test('logout cancels terminal retry and ignores every stale callback', async () => {
  const view = render(tree());
  await flush();
  const connection = mockConnections[0];
  close(connection);
  mockUserId = null;
  view.rerender(tree());
  expect(screen.getByTestId('status')).toHaveTextContent('offline:none');
  expect(jest.getTimerCount()).toBe(0);
  act(() => {
    connection.reconnected();
    connection.closed();
  });
  await advance(60000);
  expect(connection.start).toHaveBeenCalledTimes(1);
  expect(connection.stop).toHaveBeenCalled();
  expect(screen.getByTestId('status')).toHaveTextContent('offline:none');
});

test('a user switch cancels the old retry and cannot accept its reconnect or access events', async () => {
  const view = render(tree());
  await flush();
  const old = mockConnections[0];
  close(old);
  mockUserId = 8;
  view.rerender(tree());
  await flush();
  const current = mockConnections[1];
  const invalidated = jest.fn();
  window.addEventListener('taskrite:workspace-authorization-changed', invalidated);
  try {
    act(() => {
      old.reconnected();
      old.closed();
      old.handlers.get('DashboardAccessChanged').forEach((callback: Function) => callback({ productId: 3 }));
    });
    await advance(60000);
    expect(old.start).toHaveBeenCalledTimes(1);
    expect(current.start).toHaveBeenCalledTimes(1);
    expect(invalidated).not.toHaveBeenCalled();
    expect(screen.getByTestId('status')).toHaveTextContent('online:1');
  } finally {
    window.removeEventListener('taskrite:workspace-authorization-changed', invalidated);
  }
});

test('last unmount cancels retry and late terminal callbacks cannot recreate it', async () => {
  const view = render(tree());
  await flush();
  const connection = mockConnections[0];
  close(connection);
  view.unmount();
  expect(jest.getTimerCount()).toBe(0);
  act(() => connection.closed());
  await advance(60000);
  expect(connection.start).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

test.each(['logout', 'unmount'])('a pending successful start cannot resurrect the hub after %s', async reason => {
  const view = render(tree());
  const connection = mockConnections[0];
  let finish!: () => void;
  connection.start.mockImplementation(
    () =>
      new Promise<void>(resolve => {
        finish = () => {
          connection.state = 'Connected';
          resolve();
        };
      }),
  );
  await flush();
  if (reason === 'logout') {
    mockUserId = null;
    view.rerender(tree());
  } else view.unmount();
  await act(async () => {
    finish();
  });
  expect(connection.state).toBe('Disconnected');
  expect(connection.stop).toHaveBeenCalled();
  expect(jest.getTimerCount()).toBe(0);
});

test('providers share one start/retry and one unmount does not retire another subscriber', async () => {
  const view = render(
    <>
      <ChatHubProvider key="first">
        <Status id="first" />
      </ChatHubProvider>
      <ChatHubProvider key="second">
        <Status id="second" />
      </ChatHubProvider>
    </>,
  );
  await flush();
  const connection = mockConnections[0];
  expect(mockConnections).toHaveLength(1);
  expect(connection.start).toHaveBeenCalledTimes(1);
  view.rerender(
    <>
      <ChatHubProvider key="second">
        <Status id="second" />
      </ChatHubProvider>
    </>,
  );
  expect(connection.stop).not.toHaveBeenCalled();
  close(connection);
  await advance(1000);
  expect(screen.getByTestId('second')).toHaveTextContent('online');
  expect(connection.start).toHaveBeenCalledTimes(2);
});

test('terminal recovery rejoins the actual task consumer before its canonical REST callback', async () => {
  let acknowledgeJoin!: () => void;
  const canonicalRead = jest.fn(async () => {}); // Mock REST boundary, not real API/SQL.
  const unused = jest.fn(),
    translate = (key: string) => key;
  const selectedTaskRef = { current: null };
  const wrapper = ({ children }: { children: React.ReactNode }) => <ChatHubProvider>{children}</ChatHubProvider>;
  const view = renderHook(
    () => {
      const hub = useChatHub();
      useTaskRealtimeSync({
        ...hub,
        currentProductId: 3,
        currentSprint: null,
        selectedTaskRef,
        setTasks: unused,
        setSelectedTask: unused,
        setEditingTask: unused,
        setShowTaskDetail: unused,
        setSubtasks: unused,
        setCdnFiles: unused,
        setColumns: unused,
        addNotification: unused,
        t: translate,
        onRealtimeRecovered: canonicalRead,
      });
      return hub;
    },
    { wrapper },
  );
  const connection = mockConnections[0];
  connection.invoke.mockImplementation((method: string) =>
    method === 'JoinProductGroup'
      ? new Promise<void>(resolve => {
          acknowledgeJoin = resolve;
        })
      : Promise.resolve(),
  );
  await flush();
  expect(canonicalRead).not.toHaveBeenCalled();
  await act(async () => acknowledgeJoin());
  expect(canonicalRead).toHaveBeenCalledTimes(1);
  close(connection);
  await flush();
  await advance(1000);
  expect(view.result.current.connection).toBe(connection);
  expect(connection.invoke.mock.calls.filter(([method]: [string]) => method === 'JoinProductGroup')).toHaveLength(2);
  expect(canonicalRead).toHaveBeenCalledTimes(1);
  await act(async () => acknowledgeJoin());
  expect(canonicalRead).toHaveBeenCalledTimes(2);
  view.unmount();
});
