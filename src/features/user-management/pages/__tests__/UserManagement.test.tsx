import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import UserManagement from '../UserManagement';
import { authFetch } from '@/lib/api/apiClient';

let mockLocale = 'tr';

jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: mockLocale }) }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: jest.fn() }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

const mockAuthFetch = authFetch as jest.MockedFunction<typeof authFetch>;

beforeEach(() => {
  mockLocale = 'tr';
  mockAuthFetch.mockReset().mockResolvedValue({
    ok: true,
    json: async () => ({ users: [] }),
  } as Response);
});

test('user directory filters have accessible names and pagination uses Turkish labels', async () => {
  render(<UserManagement />);

  await waitFor(() => expect(mockAuthFetch).toHaveBeenCalled());
  const filters = await screen.findAllByRole('textbox');
  expect(filters).toHaveLength(6);
  filters.forEach(filter => expect(filter).toHaveAccessibleName(filter.getAttribute('placeholder') || ''));
  expect(screen.getByText(/sayfa 1 \/ 1/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Önceki' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Sonraki' })).toBeDisabled();
});

test('user directory pagination uses English labels', async () => {
  mockLocale = 'en';
  render(<UserManagement />);

  await waitFor(() => expect(mockAuthFetch).toHaveBeenCalled());
  expect(screen.getByText(/page 1 \/ 1/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
});
