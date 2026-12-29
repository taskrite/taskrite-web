import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ChatMessageToasts from '../ChatMessageToasts';
import { chatToastPreview } from '../../../utils/messages/chatToast';
import { authFetch } from '@/lib/api/apiClient';
import { WORKSPACE_AUTHORIZATION_CHANGED_EVENT } from '@/lib/auth/workspaceAuthorizationEvents';

let mockProductId = 10;
let mockUserId = 1;
let mockLocation = { pathname: '/crm/tasks', search: '' };
const mockNavigate = jest.fn();
const mockHandlers = new Map<string, Function>();
const mockConnection = {
  on: jest.fn((name, handler) => mockHandlers.set(name, handler)),
  off: jest.fn((name, handler) => {
    if (mockHandlers.get(name) === handler) mockHandlers.delete(name);
  }),
};
jest.mock('react-router-dom', () => ({ useLocation: () => mockLocation, useNavigate: () => mockNavigate }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: mockUserId, username: 'self' } }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => ({ currentProductId: mockProductId }) }));
jest.mock('@/context/ChatHubContext', () => ({
  useChatHub: () => ({ connection: mockConnection, isConnected: true }),
}));
jest.mock('@/features/group-chat/context/ChatActivityContext', () => ({
  useChatActivity: () => ({ joinedGroupIds: [7] }),
}));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'tr' }) }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/components/ui/UserAvatar', () => ({
  __esModule: true,
  default: (props: any) => (
    <span data-testid="avatar" data-url={props.profileImageUrl}>
      {props.displayName}
    </span>
  ),
}));

const message = {
  id: 12,
  groupId: 7,
  userId: 2,
  username: 'ayse',
  name: 'Ayşe',
  surname: 'Yılmaz',
  avatarUrl: '/api/avatar/2',
  message: 'Merhaba',
  sentAt: new Date().toISOString(),
};
const emit = async (value = message) => {
  await act(async () => {
    await mockHandlers.get('ReceiveMessage')?.(value);
  });
};
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockHandlers.clear();
  mockConnection.on.mockImplementation((name, handler) => mockHandlers.set(name, handler));
  mockConnection.off.mockImplementation((name, handler) => {
    if (mockHandlers.get(name) === handler) mockHandlers.delete(name);
  });
  mockProductId = 10;
  mockUserId = 1;
  mockLocation = { pathname: '/crm/tasks', search: '' };
  jest.spyOn(document, 'hasFocus').mockReturnValue(true);
  (authFetch as jest.Mock).mockResolvedValue({ ok: true, json: async () => [{ id: 7 }] });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('shows sender, authenticated avatar value and text, deduplicates and opens the conversation', async () => {
  render(<ChatMessageToasts />);
  await emit();
  await emit();
  expect(screen.getAllByText('Merhaba')).toHaveLength(1);
  expect(screen.getByTestId('avatar')).toHaveAttribute('data-url', '/api/avatar/2');
  expect(screen.getAllByText('Ayşe Yılmaz')).toHaveLength(2);
  fireEvent.click(screen.getByText('Merhaba'));
  expect(mockNavigate).toHaveBeenCalledWith('/crm/chat?groupId=7&messageId=12');
  expect(screen.queryByText('Merhaba')).not.toBeInTheDocument();
});

test('ignores own messages, foreign groups and the visible active conversation', async () => {
  render(<ChatMessageToasts />);
  await emit({ ...message, userId: 1 });
  await emit({ ...message, groupId: 99 });
  mockLocation = { pathname: '/crm/chat', search: '?groupId=7' };
  await emit();
  expect(screen.queryByText('Merhaba')).not.toBeInTheDocument();
});

test('group messages show the group photo and group name above the sender', async () => {
  (authFetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => [{ id: 7, isGroup: true, name: 'Proje Ekibi', photoUrl: '/api/cdn/file/42' }],
  });
  render(<ChatMessageToasts />);
  await emit();
  expect(screen.getByTestId('avatar')).toHaveAttribute('data-url', '/api/cdn/file/42');
  const groupLabel = screen.getByText('Proje Ekibi', { selector: '[title]' });
  const sender = screen.getByText('Ayşe Yılmaz');
  expect(groupLabel.nextElementSibling).toBe(sender);
  expect(screen.getByText('Merhaba')).toBeInTheDocument();
  fireEvent.click(sender);
  expect(mockNavigate).toHaveBeenCalledWith('/crm/chat?groupId=7&messageId=12');
});

test('a group without a photo uses the group identity instead of the sender avatar', async () => {
  (authFetch as jest.Mock).mockResolvedValue({
    ok: true,
    json: async () => [{ id: 7, isGroup: true, name: 'Proje Ekibi' }],
  });
  render(<ChatMessageToasts />);
  await emit();
  expect(screen.getByTestId('avatar')).not.toHaveAttribute('data-url');
  expect(screen.getByTestId('avatar')).toHaveTextContent('Proje Ekibi');
  expect(screen.getByText('Ayşe Yılmaz')).toBeInTheDocument();
});

test('fails closed when current server membership is denied', async () => {
  (authFetch as jest.Mock).mockResolvedValue({ ok: false });
  render(<ChatMessageToasts />);
  await emit();
  expect(screen.queryByText('Merhaba')).not.toBeInTheDocument();
});

test('clears previews on scope changes and drops responses from the old identity', async () => {
  const view = render(<ChatMessageToasts />);
  await emit();
  expect(screen.getByText('Merhaba')).toBeInTheDocument();
  mockProductId = 20;
  view.rerender(<ChatMessageToasts />);
  expect(screen.queryByText('Merhaba')).not.toBeInTheDocument();
  let resolve: (value: any) => void = () => {};
  (authFetch as jest.Mock).mockReturnValue(
    new Promise(r => {
      resolve = r;
    }),
  );
  let pending: any;
  act(() => {
    pending = mockHandlers.get('ReceiveMessage')?.({ ...message, id: 13 });
  });
  mockUserId = 3;
  view.rerender(<ChatMessageToasts />);
  await act(async () => {
    resolve({ ok: true, json: async () => [{ id: 7 }] });
    await pending;
  });
  expect(screen.queryByText('Merhaba')).not.toBeInTheDocument();
});

test('authorization invalidation removes visible previews and cancels pending previews', async () => {
  render(<ChatMessageToasts />);
  await emit();
  expect(screen.getByText('Merhaba')).toBeInTheDocument();
  act(() => {
    window.dispatchEvent(new Event(WORKSPACE_AUTHORIZATION_CHANGED_EVENT));
  });
  expect(screen.queryByText('Merhaba')).not.toBeInTheDocument();
  let resolve: (value: any) => void = () => {};
  (authFetch as jest.Mock).mockReturnValue(
    new Promise(r => {
      resolve = r;
    }),
  );
  let pending: any;
  act(() => {
    pending = mockHandlers.get('ReceiveMessage')?.({ ...message, id: 13 });
  });
  act(() => {
    window.dispatchEvent(new Event(WORKSPACE_AUTHORIZATION_CHANGED_EVENT));
  });
  await act(async () => {
    resolve({ ok: true, json: async () => [{ id: 7 }] });
    await pending;
  });
  expect(screen.queryByText('Merhaba')).not.toBeInTheDocument();
});

test('renders HTML as text, caps visible notifications, expires and cleans up handlers', async () => {
  const view = render(<ChatMessageToasts />);
  for (let id = 12; id < 16; id++) await emit({ ...message, id, message: '<img src=x onerror=alert(1)>' });
  expect(screen.getAllByText('<img src=x onerror=alert(1)>')).toHaveLength(3);
  expect(view.container.querySelector('img')).toBeNull();
  act(() => {
    jest.advanceTimersByTime(8000);
  });
  expect(screen.queryByText('<img src=x onerror=alert(1)>')).not.toBeInTheDocument();
  view.unmount();
  expect(mockHandlers.has('ReceiveMessage')).toBe(false);
});

test.each([
  [{ type: 'task', task: { id: 1 } }, /görev/i],
  [{ type: 'support_ticket', ticket: { id: 1 } }, /taleb|ticket/i],
  [{ type: 'cdn_file', file: { mimeType: 'image/png' } }, /fotoğraf/i],
  [{ type: 'cdn_file', file: { mimeType: 'application/pdf' } }, /dosya|belge/i],
])('summarizes shared content without leaking JSON: %j', (embed, expected) => {
  expect(chatToastPreview(JSON.stringify(embed), 'tr')).toMatch(expected);
});

test('handles malformed and unknown embeds and limits text length', () => {
  expect(chatToastPreview('{"type":"cdn_file","file":{"mimeType":{}}}', 'tr')).toBe('Bir mesaj gönderdi');
  expect(chatToastPreview('{"secret":"metadata"}', 'en')).toBe('Sent a message');
  expect(chatToastPreview('a'.repeat(500), 'tr')).toHaveLength(181);
});
