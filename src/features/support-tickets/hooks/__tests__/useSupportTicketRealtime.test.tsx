import { renderHook } from '@testing-library/react';
import { useSupportTicketRealtime } from '../useSupportTicketRealtime';

const mockHandlers = new Map<string, (payload: unknown) => void>();
const mockConnection = {
  on: (event: string, handler: (payload: unknown) => void) => mockHandlers.set(event, handler),
  off: (event: string) => mockHandlers.delete(event),
  invoke: jest.fn(async () => undefined),
};
const mockHub = { connection: mockConnection, isConnected: true };
const mockAddNotification = jest.fn();
jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => mockHub }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/context/NotificationContext', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));

beforeEach(() => {
  mockHandlers.clear();
  mockHub.isConnected = true;
  mockConnection.invoke.mockClear().mockImplementation(async () => undefined);
});

const emit = (payload: unknown) => mockHandlers.get('SupportTicketChanged')?.(payload);

test('delivers changes of this workspace to the handlers of the latest render', () => {
  const first = jest.fn();
  const second = jest.fn();
  const { rerender, unmount } = renderHook(
    ({ onChange }) => useSupportTicketRealtime(3, { onChange, onResync: jest.fn() }),
    { initialProps: { onChange: first } },
  );
  rerender({ onChange: second });
  emit({ productId: 4, ticketId: 9, action: 'updated' });
  emit({ ProductId: 3, TicketId: 9, Action: 'deleted' });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
  const [change, isActive] = second.mock.calls[0];
  expect(change).toEqual({ productId: 3, ticketId: 9, action: 'deleted' });
  expect(isActive()).toBe(true);
  unmount();
  expect(isActive()).toBe(false);
  expect(mockHandlers.size).toBe(0);
});

test('resyncs only on a reconnect after a drop', () => {
  const onResync = jest.fn();
  const { rerender } = renderHook(() => useSupportTicketRealtime(3, { onChange: jest.fn(), onResync }));
  expect(onResync).not.toHaveBeenCalled();
  mockHub.isConnected = false;
  rerender();
  mockHub.isConnected = true;
  rerender();
  expect(onResync).toHaveBeenCalledTimes(1);
});
