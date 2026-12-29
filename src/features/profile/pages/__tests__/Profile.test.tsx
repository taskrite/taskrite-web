import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import Profile from '../Profile';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';

const mockAddNotification = jest.fn();
const mockConfirm = jest.fn();
const mockGuard = jest.fn(async (action: () => Promise<void>) => action());
const mockNavigate = jest.fn();
const mockIdentity = { userId: 7, username: 'ada', email: 'ada@example.test', role: 'user' };
let mockUser: typeof mockIdentity | null = mockIdentity;
let mockProductId = 101;
let mockRevision = 0;
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/features/group-chat/components/presence/AvailabilitySelector', () => ({
  AvailabilitySelector: () => null,
}));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser, logout: jest.fn() }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({
    currentProductId: mockProductId,
    currentProduct: mockProductId === 101 ? 'Atlas' : 'Boreal',
    currentAccountName: 'Northwind',
    validationRevision: mockRevision,
  }),
}));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/NotificationContext', () => ({
  useNotification: () => ({ addNotification: mockAddNotification }),
}));
jest.mock('@/context/AppDialogContext', () => ({ useAppDialog: () => ({ guard: mockGuard, confirm: mockConfirm }) }));
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate }));

const profile = {
  name: 'Ada',
  surName: 'Lovelace',
  mail: 'ada@example.test',
  phone: '+1 555 0100',
  location: 'London',
  description: 'Analytical engine enthusiast',
  role: 'Product Owner',
  department: 'Engineering',
  totalTasks: 8,
  completedTasks: 5,
  hoursLogged: 12,
  resolvedTickets: 2,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockUser = mockIdentity;
  mockProductId = 101;
  mockRevision = 0;
  mockConfirm.mockResolvedValue(true);
  mockGuard.mockImplementation(async action => action());
  (authFetch as jest.Mock).mockImplementation(async (_url: string, init?: RequestInit) =>
    init?.method === 'PUT' ? { ok: true } : { ok: true, json: async () => profile },
  );
});

test('shows workspace and product separately in profile identity and overview', async () => {
  render(<Profile />);
  expect(await screen.findByRole('heading', { name: 'Ada Lovelace' })).toBeInTheDocument();
  expect(screen.getAllByText('Northwind').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Atlas').length).toBeGreaterThan(0);
  expect(authFetch).toHaveBeenCalledWith(API_URLS.userProfile(101));
});

test('saves profile fields through the existing product-scoped profile API', async () => {
  render(<Profile />);
  await screen.findByRole('heading', { name: 'Ada Lovelace' });
  fireEvent.click(screen.getAllByRole('button', { name: 'Edit profile' })[0]);
  fireEvent.change(document.querySelector('input[autocomplete="given-name"]') as HTMLInputElement, {
    target: { value: 'Augusta' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
  await screen.findByRole('heading', { name: 'Augusta Lovelace' });
  expect(authFetch).toHaveBeenCalledWith(API_URLS.userProfile(101), expect.objectContaining({ method: 'PUT' }));
  expect(mockAddNotification).toHaveBeenCalledWith(expect.any(String), 'success', 3500, expect.any(String));
});

test('keeps the existing unsaved-change confirmation when closing the profile drawer', async () => {
  render(<Profile />);
  await screen.findByRole('heading', { name: 'Ada Lovelace' });
  fireEvent.click(screen.getAllByRole('button', { name: 'Edit profile' })[0]);
  fireEvent.change(document.querySelector('input[autocomplete="given-name"]') as HTMLInputElement, {
    target: { value: 'Augusta' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await waitFor(() => expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ variant: 'danger' })));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Edit profile' })).not.toBeInTheDocument());
});

test('discards a late profile response after a product change and clears identity on logout', async () => {
  let complete!: (response: unknown) => void;
  (authFetch as jest.Mock).mockImplementation((url: string) =>
    url === API_URLS.userProfile(101)
      ? new Promise(resolve => {
          complete = resolve;
        })
      : Promise.resolve({
          ok: true,
          json: async () => ({ ...profile, name: 'Grace', surName: 'Hopper', totalTasks: 2 }),
        }),
  );
  const { rerender } = render(<Profile />);
  await waitFor(() => expect(complete).toBeDefined());
  mockProductId = 102;
  rerender(<Profile />);
  await screen.findByRole('heading', { name: 'Grace Hopper' });
  await act(async () => {
    complete({ ok: true, json: async () => profile });
  });
  expect(screen.queryByRole('heading', { name: 'Ada Lovelace' })).not.toBeInTheDocument();
  mockUser = null;
  rerender(<Profile />);
  expect(screen.queryByText('Grace Hopper')).not.toBeInTheDocument();
});

test('a denied revalidation clears scoped statistics and closes the edit dialog', async () => {
  const { rerender } = render(<Profile />);
  await screen.findByRole('heading', { name: 'Ada Lovelace' });
  fireEvent.click(screen.getAllByRole('button', { name: 'Edit profile' })[0]);
  fireEvent.change(document.querySelector('input[autocomplete="given-name"]')!, { target: { value: 'Private draft' } });
  (authFetch as jest.Mock).mockResolvedValue({ ok: false, status: 403 });
  mockRevision += 1;
  rerender(<Profile />);
  expect(await screen.findByText('Profile access could not be verified.')).toBeInTheDocument();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByText('Analytical engine enthusiast')).not.toBeInTheDocument();
});

test('a failed save retains the draft and does not announce success', async () => {
  render(<Profile />);
  await screen.findByRole('heading', { name: 'Ada Lovelace' });
  fireEvent.click(screen.getAllByRole('button', { name: 'Edit profile' })[0]);
  const save = screen.getByRole('button', { name: 'Save changes' });
  expect(save).toBeDisabled();
  const field = document.querySelector('input[autocomplete="given-name"]')!;
  fireEvent.change(field, { target: { value: 'Augusta' } });
  (authFetch as jest.Mock).mockResolvedValue({ ok: false, status: 503 });
  fireEvent.click(save);
  await waitFor(() => expect(save).toBeEnabled());
  expect(field).toHaveValue('Augusta');
  expect(mockAddNotification).not.toHaveBeenCalled();
});
