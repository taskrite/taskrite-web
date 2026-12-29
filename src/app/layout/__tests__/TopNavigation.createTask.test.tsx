import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import TopNavigation from '../TopNavigation';
import { LanguageProvider } from '@/context/LanguageContext';
const mockNavigate = jest.fn();
let mockStatus = 'authorized',
  mockRole = 'Software Developer';
const mockProduct: number | null = 7;
const mockLogout = jest.fn();
let mockPath = '/crm/task-management';
jest.mock('react-router-dom', () => ({ useNavigate: () => mockNavigate, useLocation: () => ({ pathname: mockPath }) }));
jest.mock('@/features/task-management/components/editor/QuickTaskDialog', () => ({
  QuickTaskDialog: ({ productId }: { productId: number }) => (
    <div role="dialog" aria-label={`quick task ${productId}`} />
  ),
}));
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { userId: 1, username: 'Synthetic' }, logout: mockLogout }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light', toggleTheme: jest.fn() }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({ currentProductId: mockProduct, currentProduct: 'Synthetic' }),
}));
jest.mock('@/context/SidebarContext', () => ({
  useSidebarCollapse: () => ({ isCollapsed: false, setIsCollapsed: jest.fn() }),
}));
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  useWorkspaceExperience: () => ({
    authorizationStatus: mockStatus,
    productRoleName: mockRole,
    isRestrictedSupportUser: false,
  }),
}));
jest.mock('@/lib/api/apiClient', () => ({
  authFetch: jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) }),
}));
jest.mock('@/features/notifications/components/NotificationBell', () => () => null);
jest.mock('@/features/group-chat/components/presence/AvailabilitySelector', () => ({
  AvailabilitySelector: () => null,
}));
jest.mock('@/features/group-chat/components/presence/AvailabilityDot', () => ({ AvailabilityDot: () => null }));
test('topbar uses the scoped create intent and hides it while authorization is pending or absent', async () => {
  document.cookie = 'preferredLanguage=;max-age=0;path=/';
  const tree = (
    <LanguageProvider initialLocale="en">
      <TopNavigation mobileSidebarOpen={false} onMenuOpen={() => {}} onSearchOpen={() => {}} />
    </LanguageProvider>
  );
  const view = render(tree);
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: /New task/ }));
  expect(mockNavigate).toHaveBeenCalledWith('/crm/task-management?newTask=1&createProductId=7');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  mockStatus = 'pending';
  view.rerender(
    <LanguageProvider initialLocale="en">
      <TopNavigation mobileSidebarOpen={false} onMenuOpen={() => {}} onSearchOpen={() => {}} />
    </LanguageProvider>,
  );
  expect(screen.queryByRole('button', { name: /New task/ })).not.toBeInTheDocument();
  mockStatus = 'authorized';
  mockRole = 'Other';
  view.rerender(
    <LanguageProvider>
      <TopNavigation mobileSidebarOpen={false} onMenuOpen={() => {}} onSearchOpen={() => {}} />
    </LanguageProvider>,
  );
  expect(screen.queryByRole('button', { name: /New task/ })).not.toBeInTheDocument();
});

test('logout waits for session cleanup and replaces the route with login', async () => {
  mockNavigate.mockClear();
  let finish!: () => void;
  mockLogout.mockImplementation(
    () =>
      new Promise<void>(resolve => {
        finish = resolve;
      }),
  );
  render(
    <LanguageProvider initialLocale="en">
      <TopNavigation mobileSidebarOpen={false} onMenuOpen={() => {}} onSearchOpen={() => {}} />
    </LanguageProvider>,
  );
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: 'Synthetic' }));
  fireEvent.click(screen.getByRole('menuitem', { name: /Log ?out|Sign out/i }));
  expect(mockLogout).toHaveBeenCalledTimes(1);
  expect(mockNavigate).not.toHaveBeenCalled();
  await act(async () => {
    finish();
  });
  expect(mockNavigate).toHaveBeenCalledWith('/login', { replace: true });
});

test('outside the board the create action opens the quick task dialog in place', async () => {
  mockNavigate.mockClear();
  mockStatus = 'authorized';
  mockRole = 'Software Developer';
  mockPath = '/crm/billing';
  render(
    <LanguageProvider initialLocale="en">
      <TopNavigation mobileSidebarOpen={false} onMenuOpen={() => {}} onSearchOpen={() => {}} />
    </LanguageProvider>,
  );
  await act(async () => {});
  fireEvent.click(screen.getByRole('button', { name: /New task/ }));
  expect(screen.getByRole('dialog', { name: 'quick task 7' })).toBeInTheDocument();
  expect(mockNavigate).not.toHaveBeenCalled();
  mockPath = '/crm/task-management';
});
