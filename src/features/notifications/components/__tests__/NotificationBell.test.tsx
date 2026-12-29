import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import NotificationBell from '../NotificationBell';

const mockNavigate = jest.fn(),
  mockMarkAsRead = jest.fn(),
  mockDelete = jest.fn(),
  mockRetry = jest.fn();
const mockSelect = jest.fn();
let mockProductId = 101;
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 } }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({
    products: [{ id: 202, name: 'Atlas', accountId: 22, accountName: 'Company B' }],
    currentProductId: mockProductId,
    currentAccountId: 11,
    setCurrentProduct: mockSelect,
  }),
}));
jest.mock('@/lib/api/apiClient', () => ({
  authFetch: async () => ({ ok: true, json: async () => ({ id: 8, productId: 202 }) }),
}));
let mockLoadState: 'ready' | 'error' = 'ready';
let mockMessages: any[] = [];
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ locale: 'en', t: jest.requireActual('@/i18n').getT('en') }),
}));
jest.mock('../../context/MessageContext', () => ({
  useMessage: () => ({
    messages: mockMessages,
    unreadCount: mockMessages.filter(item => !item.read).length,
    loadState: mockLoadState,
    fetchMessages: mockRetry,
    markAsRead: mockMarkAsRead,
    markAllAsRead: jest.fn(),
    deleteMessage: mockDelete,
  }),
}));

beforeEach(() => {
  mockProductId = 101;
  mockLoadState = 'ready';
  mockMessages = [];
  jest.clearAllMocks();
});

test.each(['2026-11-04 12:00:00', '2026-11-04T12:00:00+03:00', '2026-11-04T09:00:00Z'])(
  'a new notification is just now for timestamp %s',
  timestamp => {
    jest.useFakeTimers().setSystemTime(new Date('2026-11-04T09:00:00Z'));
    try {
      mockMessages = [
        { id: 8, title: 'Fresh reply', content: 'New message', category: 'support', read: false, timestamp },
      ];
      render(<NotificationBell />);
      fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
      expect(screen.getByText('Just now')).toBeInTheDocument();
      expect(screen.queryByText(/11.*hours? ago/i)).not.toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  },
);

test('a notification delete is separate from opening and marking it read', async () => {
  mockMessages = [
    {
      id: 8,
      title: 'Ticket update',
      content: 'A reply arrived',
      category: 'support',
      read: false,
      timestamp: new Date().toISOString(),
      actionUrl: '/crm/support-tickets/8?productId=202',
    },
  ];
  render(<NotificationBell />);
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(mockDelete).toHaveBeenCalledWith(8);
  expect(mockMarkAsRead).not.toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: /Ticket update/ }));
  await waitFor(() => expect(mockMarkAsRead).toHaveBeenCalledWith(8));
  expect(mockSelect).toHaveBeenCalledWith(202);
  expect(mockNavigate).toHaveBeenCalledWith('/crm/support-tickets/8?workspace=202');
});

test('loading failure offers a retry and Escape restores the trigger focus', () => {
  mockLoadState = 'error';
  render(<NotificationBell />);
  const trigger = screen.getByRole('button', { name: 'Notifications' });
  fireEvent.click(trigger);
  expect(screen.getByRole('alert')).toHaveTextContent('Notifications could not be loaded.');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(mockRetry).toHaveBeenCalledTimes(1);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(trigger).toHaveFocus();
  expect(screen.queryByRole('dialog', { name: 'Notifications' })).not.toBeInTheDocument();
});

test('read failure stays visible after navigation and retries without changing destination', async () => {
  mockMessages = [
    {
      id: 8,
      title: 'Read failure fixture',
      content: 'test',
      category: 'support',
      read: false,
      timestamp: new Date().toISOString(),
      actionUrl: '/crm/support-tickets/8?productId=202',
    },
  ];
  mockMarkAsRead.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
  render(<NotificationBell />);
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  fireEvent.click(screen.getByRole('button', { name: /Read failure fixture/ }));
  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/crm/support-tickets/8?workspace=202'));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent('The update failed');
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  expect(mockMarkAsRead).toHaveBeenCalledTimes(2);
  expect(mockNavigate).toHaveBeenCalledTimes(1);
});

test('an opening started in the first A cannot navigate after A → B → A', async () => {
  mockMessages = [
    {
      id: 8,
      title: 'Ticket update',
      content: 'A reply arrived',
      category: 'support',
      read: false,
      timestamp: new Date().toISOString(),
      actionUrl: '/crm/support-tickets/8?productId=202',
    },
  ];
  let finishRead!: (success: boolean) => void;
  mockMarkAsRead.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finishRead = resolve;
      }),
  );
  const view = render(<NotificationBell />);
  fireEvent.click(screen.getByRole('button', { name: 'Notifications' }));
  fireEvent.click(screen.getByRole('button', { name: /Ticket update/ }));
  await waitFor(() => expect(mockMarkAsRead).toHaveBeenCalledWith(8));
  mockProductId = 202;
  view.rerender(<NotificationBell />);
  mockProductId = 101;
  view.rerender(<NotificationBell />);
  await act(async () => {
    finishRead(false);
  });
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(mockSelect).not.toHaveBeenCalled();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
