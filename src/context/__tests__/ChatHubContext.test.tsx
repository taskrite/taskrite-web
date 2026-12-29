import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { ChatHubProvider, useChatHub } from '../ChatHubContext';

let mockUserId = 1;
const mockConnections: any[] = [];
jest.mock('../AuthContext', () => ({ useAuth: () => ({ user: { userId: mockUserId } }) }));
jest.mock('@/lib/api/apiClient', () => ({ getAccessToken: () => 'test-token' }));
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
      const connection: any = {
        state: 'Disconnected',
        handlers: {},
        on: jest.fn((name: string, callback: Function) => {
          connection.handlers[name] = callback;
        }),
        onreconnecting: (fn: Function) => {
          connection.reconnecting = fn;
        },
        onreconnected: (fn: Function) => {
          connection.reconnected = fn;
        },
        onclose: (fn: Function) => {
          connection.closed = fn;
        },
        start: jest.fn(async () => {
          connection.state = 'Connected';
        }),
        stop: jest.fn(async () => {
          connection.state = 'Disconnected';
          connection.closed?.();
        }),
      };
      mockConnections.push(connection);
      return connection;
    }
  },
}));
function Status() {
  const { isConnected, connection } = useChatHub();
  return (
    <>
      <div>{isConnected ? 'online' : 'offline'}</div>
      <span data-testid="connection">{mockConnections.indexOf(connection)}</span>
    </>
  );
}

test('rapid account login changes cannot reuse the previous user hub or receive its close events', async () => {
  jest.useFakeTimers();
  const view = render(
    <ChatHubProvider>
      <Status />
    </ChatHubProvider>,
  );
  await act(async () => {});
  expect(screen.getByText('online')).toBeInTheDocument();
  mockUserId = 2;
  await act(async () => {
    view.rerender(
      <ChatHubProvider>
        <Status />
      </ChatHubProvider>,
    );
  });
  expect(mockConnections).toHaveLength(2);
  expect(mockConnections[0].stop).toHaveBeenCalled();
  expect(screen.getByTestId('connection')).toHaveTextContent('1');
  act(() => mockConnections[0].closed());
  expect(screen.getByText('online')).toBeInTheDocument();
  view.unmount();
  await act(async () => {
    jest.advanceTimersByTime(1100);
  });
  expect(mockConnections[1].stop).toHaveBeenCalled();
  jest.useRealTimers();
});

test('only the current authenticated hub relays authorization invalidation metadata', async () => {
  jest.useFakeTimers();
  mockUserId = 3;
  const listener = jest.fn();
  window.addEventListener('taskrite:workspace-authorization-changed', listener);
  const view = render(
    <ChatHubProvider>
      <Status />
    </ChatHubProvider>,
  );
  await act(async () => {});
  const active = mockConnections[mockConnections.length - 1];
  const callback = (connection: any) => connection.handlers.DashboardAccessChanged;
  act(() => callback(active)({ ProductId: 1 }));
  expect(listener).toHaveBeenCalledTimes(1);
  expect(listener.mock.calls[0][0].detail).toEqual({ productId: 1 });
  act(() => callback(mockConnections[0])({ ProductId: 1 }));
  expect(listener).toHaveBeenCalledTimes(1);
  act(() => active.reconnected());
  expect(listener).toHaveBeenCalledTimes(2);
  view.unmount();
  await act(async () => {
    jest.advanceTimersByTime(1100);
  });
  window.removeEventListener('taskrite:workspace-authorization-changed', listener);
  jest.useRealTimers();
});
