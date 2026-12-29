import React from 'react';
import { act, render, screen } from '@testing-library/react';
import { ChatActivityProvider, useChatActivity } from '../ChatActivityContext';
import { authFetch } from '@/lib/api/apiClient';

let mockProductId = 10;
let mockConnected = true;
const mockHandlers = new Map<string, Set<(...args: any[]) => void>>();
const joinResult = (method: string, arg: unknown) => Promise.resolve(method === 'JoinGroups' ? arg : undefined);
const mockConnection = {
  invoke: jest.fn(joinResult),
  on: jest.fn((event, handler) => {
    if (!mockHandlers.has(event)) mockHandlers.set(event, new Set());
    mockHandlers.get(event)!.add(handler);
  }),
  off: jest.fn((event, handler) => mockHandlers.get(event)?.delete(handler)),
};
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 1, username: 'me' } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentProductId: mockProductId }) }));
jest.mock('@/context/ChatHubContext', () => ({
  useChatHub: () => ({ connection: mockConnection, isConnected: mockConnected }),
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

function Status({ page = 'dashboard' }: { page?: string }) {
  const { unreadCount, joinedGroupIds, refreshChatActivity, conversationListVersion } = useChatActivity();
  return (
    <>
      <span>{page}</span>
      <output data-testid="unread">{unreadCount}</output>
      <output data-testid="groups">{joinedGroupIds.join(',')}</output>
      <output data-testid="version">{conversationListVersion}</output>
      <button onClick={refreshChatActivity}>refresh</button>
    </>
  );
}
const respond = (groups: Array<{ id: number; unreadCount: number; isMuted?: boolean }>) => {
  (authFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => groups });
};
async function emit(event: string, ...args: any[]) {
  await act(async () => {
    mockHandlers.get(event)?.forEach(handler => handler(...args));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockHandlers.clear();
  mockProductId = 10;
  mockConnected = true;
  mockConnection.invoke.mockImplementation(joinResult);
  mockConnection.on.mockImplementation((event, handler) => {
    if (!mockHandlers.has(event)) mockHandlers.set(event, new Set());
    mockHandlers.get(event)!.add(handler);
  });
  mockConnection.off.mockImplementation((event, handler) => mockHandlers.get(event)?.delete(handler));
  respond([
    { id: 1, unreadCount: 2 },
    { id: 2, unreadCount: 3 },
  ]);
});
afterEach(() => {
  jest.useRealTimers();
});

test('joins conversations outside chat and keeps presence across page changes', async () => {
  const view = render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  expect(mockConnection.invoke).toHaveBeenCalledWith('JoinGroups', [1, 2]);
  expect(mockConnection.invoke).not.toHaveBeenCalledWith('JoinGroup', expect.anything());
  expect(screen.getByTestId('unread')).toHaveTextContent('5');
  view.rerender(
    <ChatActivityProvider>
      <Status page="tasks" />
    </ChatActivityProvider>,
  );
  expect(mockConnection.invoke).not.toHaveBeenCalledWith('LeaveGroup', expect.anything());
  view.unmount();
  expect(mockConnection.invoke).toHaveBeenCalledWith('LeaveGroup', 1);
  expect(mockConnection.invoke).toHaveBeenCalledWith('LeaveGroup', 2);
});

test('counts new messages locally once, and re-reads server counts on your own read receipt', async () => {
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  const fetches = (authFetch as jest.Mock).mock.calls.length;
  await emit('ReceiveMessage', { id: 50, groupId: 1, userId: 2 });
  await emit('ReceiveMessage', { id: 50, groupId: 1, userId: 2 });
  expect(screen.getByTestId('unread')).toHaveTextContent('6');
  expect(authFetch).toHaveBeenCalledTimes(fetches);
  respond([
    { id: 1, unreadCount: 0 },
    { id: 2, unreadCount: 3 },
  ]);
  await emit('MessagesRead', 1, 'ME');
  expect(screen.getByTestId('unread')).toHaveTextContent('3');
  expect(mockConnection.invoke).toHaveBeenCalledTimes(1);
});

test('does not count your own messages or muted conversations, and ignores other members reading', async () => {
  respond([
    { id: 1, unreadCount: 2 },
    { id: 2, unreadCount: 3, isMuted: true },
  ]);
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  expect(screen.getByTestId('unread')).toHaveTextContent('2');
  const fetches = (authFetch as jest.Mock).mock.calls.length;
  await emit('ReceiveMessage', { id: 60, groupId: 1, userId: 1 });
  await emit('ReceiveMessage', { id: 61, groupId: 2, userId: 2 });
  await emit('MessagesRead', 1, 'someone-else');
  expect(screen.getByTestId('unread')).toHaveTextContent('2');
  expect(authFetch).toHaveBeenCalledTimes(fetches);
});

test('re-reads the list for a message it cannot place', async () => {
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  const fetches = (authFetch as jest.Mock).mock.calls.length;
  respond([
    { id: 1, unreadCount: 2 },
    { id: 2, unreadCount: 3 },
    { id: 4, unreadCount: 1 },
  ]);
  await emit('ReceiveMessage', { id: 70, groupId: 4, userId: 2 });
  expect(authFetch).toHaveBeenCalledTimes(fetches + 1);
  expect(screen.getByTestId('unread')).toHaveTextContent('6');
  expect(screen.getByTestId('groups')).toHaveTextContent('1,2,4');
});

test('a message that arrives while the list is being read is settled by reading it again', async () => {
  let resolveFirst!: (value: unknown) => void;
  (authFetch as jest.Mock).mockReturnValueOnce(
    new Promise(resolve => {
      resolveFirst = resolve;
    }),
  );
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  await emit('ReceiveMessage', { id: 80, groupId: 1, userId: 2 });
  respond([
    { id: 1, unreadCount: 3 },
    { id: 2, unreadCount: 3 },
  ]);
  await act(async () => {
    resolveFirst({
      ok: true,
      json: async () => [
        { id: 1, unreadCount: 2 },
        { id: 2, unreadCount: 3 },
      ],
    });
  });
  expect(authFetch).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId('unread')).toHaveTextContent('6');
});

test('joins one by one when the server does not offer JoinGroups', async () => {
  mockConnection.invoke.mockImplementation((method: string) =>
    method === 'JoinGroups' ? Promise.reject(new Error('Method does not exist.')) : Promise.resolve(undefined),
  );
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  expect(mockConnection.invoke).toHaveBeenCalledWith('JoinGroup', 1);
  expect(mockConnection.invoke).toHaveBeenCalledWith('JoinGroup', 2);
  expect(screen.getByTestId('groups')).toHaveTextContent('1,2');
});

test('keeps only the groups the server joined', async () => {
  mockConnection.invoke.mockImplementation((method: string) =>
    Promise.resolve(method === 'JoinGroups' ? [2] : undefined),
  );
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  expect(screen.getByTestId('groups')).toHaveTextContent('2');
});

test('counts a message that also mentions you once', async () => {
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  // The server already counts the message when its mention notification arrives.
  respond([
    { id: 1, unreadCount: 3 },
    { id: 2, unreadCount: 3 },
  ]);
  await emit('ReceiveNotification', { conversationId: 1 });
  await emit('ReceiveMessage', { id: 90, groupId: 1, userId: 2 });
  expect(screen.getByTestId('unread')).toHaveTextContent('6');
});

test('discovers new conversations from notifications and polling, and leaves removed ones', async () => {
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  respond([{ id: 3, unreadCount: 1 }]);
  await emit('ReceiveNotification', { conversationId: 3 });
  expect(mockConnection.invoke).toHaveBeenCalledWith('JoinGroups', [3]);
  expect(mockConnection.invoke).toHaveBeenCalledWith('LeaveGroup', 1);
  expect(screen.getByTestId('groups')).toHaveTextContent('3');
  respond([{ id: 3, unreadCount: 4 }]);
  await act(async () => {
    jest.advanceTimersByTime(30000);
  });
  expect(screen.getByTestId('unread')).toHaveTextContent('4');
});

test('rejoins groups after reconnect and preserves other event subscribers on cleanup', async () => {
  const externalListener = jest.fn();
  mockConnection.on('ReceiveMessage', externalListener);
  const view = render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  mockConnected = false;
  view.rerender(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  mockConnected = true;
  await act(async () => {
    view.rerender(
      <ChatActivityProvider>
        <Status />
      </ChatActivityProvider>,
    );
  });
  expect(mockConnection.invoke.mock.calls.filter(([method]) => method === 'JoinGroups')).toHaveLength(2);
  view.unmount();
  await emit('ReceiveMessage', {});
  expect(externalListener).toHaveBeenCalledTimes(1);
  expect(mockHandlers.get('ReceiveMessage')?.size).toBe(1);
});

test('ignores old product responses when the product changes', async () => {
  let resolveOld!: (value: unknown) => void;
  (authFetch as jest.Mock).mockReturnValueOnce(
    new Promise(resolve => {
      resolveOld = resolve;
    }),
  );
  const view = render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  mockProductId = 20;
  respond([{ id: 7, unreadCount: 8 }]);
  await act(async () => {
    view.rerender(
      <ChatActivityProvider>
        <Status />
      </ChatActivityProvider>,
    );
  });
  await act(async () => {
    resolveOld({ ok: true, json: async () => [{ id: 99, unreadCount: 99 }] });
  });
  expect(screen.getByTestId('unread')).toHaveTextContent('8');
  expect(mockConnection.invoke).not.toHaveBeenCalledWith('JoinGroups', [99]);
});

test('skips the safety poll while the tab is hidden and catches up when it is shown', async () => {
  const visibility = jest.spyOn(document, 'visibilityState', 'get');
  try {
    render(
      <ChatActivityProvider>
        <Status />
      </ChatActivityProvider>,
    );
    await act(async () => {});
    const initial = (authFetch as jest.Mock).mock.calls.length;
    visibility.mockReturnValue('hidden');
    await act(async () => {
      jest.advanceTimersByTime(90000);
    });
    expect(authFetch).toHaveBeenCalledTimes(initial);
    respond([
      { id: 1, unreadCount: 7 },
      { id: 2, unreadCount: 0 },
    ]);
    visibility.mockReturnValue('visible');
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(authFetch).toHaveBeenCalledTimes(initial + 1);
    expect(screen.getByTestId('unread')).toHaveTextContent('7');
  } finally {
    visibility.mockRestore();
  }
});

test('retries a failed initial request on focus', async () => {
  (authFetch as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  await act(async () => {
    window.dispatchEvent(new Event('focus'));
  });
  expect(screen.getByTestId('unread')).toHaveTextContent('5');
});

test('discovers a newly created group immediately from the personal SignalR event', async () => {
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  respond([
    { id: 1, unreadCount: 2 },
    { id: 2, unreadCount: 3 },
    { id: 9, unreadCount: 0 },
  ]);
  await emit('ConversationListChanged', { productId: 10, groupId: 9 });
  expect(screen.getByTestId('groups')).toHaveTextContent('1,2,9');
  expect(mockConnection.invoke).toHaveBeenCalledWith('JoinGroups', [9]);
  await emit('ReceiveMessage', { groupId: 9, id: 100, userId: 2 });
  expect(screen.getByTestId('unread')).toHaveTextContent('6');
});

test('ignores conversation events for other products and removes its listener on unmount', async () => {
  const view = render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  const calls = (authFetch as jest.Mock).mock.calls.length;
  await emit('ConversationListChanged', { productId: 20, groupId: 9 });
  expect(authFetch).toHaveBeenCalledTimes(calls);
  view.unmount();
  expect(mockHandlers.get('ConversationListChanged')?.size).toBe(0);
});

test('notifies the chat page about metadata changes even when group memberships stay the same', async () => {
  render(
    <ChatActivityProvider>
      <Status />
    </ChatActivityProvider>,
  );
  await act(async () => {});
  expect(screen.getByTestId('version')).toHaveTextContent('0');
  await emit('ConversationListChanged', { productId: 10, groupId: 1 });
  expect(screen.getByTestId('version')).toHaveTextContent('1');
  expect(screen.getByTestId('groups')).toHaveTextContent('1,2');
  expect(mockConnection.invoke).toHaveBeenCalledTimes(1);
  await emit('ConversationListChanged', { productId: 20, groupId: 1 });
  expect(screen.getByTestId('version')).toHaveTextContent('1');
});
