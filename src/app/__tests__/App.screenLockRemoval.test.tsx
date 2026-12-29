import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../App';
import { removeLegacyScreenLockState } from '@/lib/browser/removeLegacyScreenLockState';

// Real App routing/provider composition; module data and auth are doubles here.
// Real session expiry/refresh is exercised separately in AuthRefreshTiming.test.tsx.
let mockTheme = 'light';
let mockProduct = { currentAccountId: 1, currentProductId: 2, hasProducts: true, isLoading: false };
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  const router = jest.requireActual('react-router');
  return { ...router, BrowserRouter: router.MemoryRouter };
});
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true, isEnterpriseDeployment: false }));
jest.mock('@/context/AuthContext', () => ({
  AuthProvider: ({ children }: any) => children,
  useAuth: () => ({ authStatus: 'authenticated', user: { userId: 7, username: 'Synthetic' } }),
}));
jest.mock('@/context/ThemeContext', () => ({
  ThemeProvider: ({ children }: any) => children,
  useTheme: () => ({ theme: mockTheme }),
}));
jest.mock('@/context/ProductContext', () => ({
  ProductProvider: ({ children }: any) => children,
  useProduct: () => mockProduct,
}));
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  WorkspaceExperienceProvider: ({ children }: any) => children,
}));
jest.mock('@/context/NotificationContext', () => ({
  NotificationProvider: ({ children }: any) => children,
  NotificationToaster: () => null,
}));
jest.mock('@/context/ChatHubContext', () => ({ ChatHubProvider: ({ children }: any) => children }));
jest.mock('@/features/group-chat/hooks/useAvailabilityPreference', () => ({
  AvailabilityPreferenceProvider: ({ children }: any) => children,
  useAvailabilityPreference: () => ({
    availability: null,
    saving: false,
    isConnected: false,
    setManualAvailability: async () => {},
  }),
}));
jest.mock('@/features/group-chat/context/ChatActivityContext', () => ({
  ChatActivityProvider: ({ children }: any) => children,
}));
jest.mock('@/features/voice-calls/context/VoiceCallProvider', () => ({
  VoiceCallProvider: ({ children }: any) => children,
}));
jest.mock('@/features/notifications/context/MessageContext', () => ({
  MessageProvider: ({ children }: any) => children,
}));
jest.mock('@/context/SidebarContext', () => ({
  SidebarProvider: ({ children }: any) => children,
  useSidebarCollapse: () => ({ isCollapsed: false }),
}));
jest.mock('../layout/sidebar/Sidebar', () => () => <nav aria-label="Sidebar" />);
jest.mock('../layout/TopNavigation', () => () => <header>TaskRite</header>);
jest.mock('../routes/ProductGuard', () => ({ __esModule: true, default: ({ children }: any) => children }));
jest.mock('@/features/task-management/components/detail/GlobalTaskDetailDrawer', () => () => null);
jest.mock('@/features/support-tickets/components/detail/GlobalTicketDetailDrawer', () => () => null);
jest.mock('@/features/global-search/components/GlobalSearch', () => ({ GlobalSearch: () => null }));
jest.mock('@/features/group-chat/components/messages/ChatMessageToasts', () => () => null);
jest.mock('@/features/voice-calls/components/CallUI', () => ({ CallPage: () => null }));
jest.mock('../routes/routeGuards', () => {
  const React = require('react');
  const dashboard = () =>
    React.createElement(
      'main',
      null,
      React.createElement('h1', null, 'Dashboard'),
      React.createElement('input', { 'aria-label': 'Draft', defaultValue: 'unsaved' }),
    );
  const wrap = ({ children }: any) => children;
  const empty = () => null;
  return {
    SupportLandingRoute: dashboard,
    RequireAuth: wrap,
    RestrictedSupportRedirect: wrap,
    WorkspaceOverlayBoundary: wrap,
    RouteGateLoading: empty,
    BillingRoute: empty,
    CheckoutRoute: empty,
    CustomerTicketRoute: empty,
    DashboardV2PreviewRoute: empty,
    SystemUserManagementRoute: empty,
  };
});

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.clear();
  sessionStorage.clear();
  mockProduct = { currentAccountId: 1, currentProductId: 2, hasProducts: true, isLoading: false };
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each(['light', 'dark'])(
  'idle App remains usable without a lock in %s mode, including old state and tab events',
  async theme => {
    mockTheme = theme;
    for (const key of ['app_locked', 'app_lock_token', 'app_last_activity', 'app_lock_tamper_count'])
      localStorage.setItem(key, key === 'app_locked' ? 'true' : 'old');
    removeLegacyScreenLockState();
    const timeout = jest.spyOn(window, 'setTimeout');
    const interval = jest.spyOn(window, 'setInterval');
    const view = render(<App />);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText('Draft'), { target: { value: 'My draft' } });
    for (const minutes of [5, 30, 120]) {
      await act(async () => {
        jest.advanceTimersByTime(minutes * 60 * 1000);
      });
      expect(screen.getByLabelText('Draft')).toHaveValue('My draft');
      expect(screen.queryByText(/Screen Locked|Ekran Kilitli/i)).not.toBeInTheDocument();
    }
    for (let i = 0; i < 10; i++) {
      fireEvent(window, new StorageEvent('storage', { key: 'app_locked', newValue: 'true' }));
      fireEvent(window, new Event('focus'));
      fireEvent(document, new Event('visibilitychange'));
    }
    expect(screen.getByLabelText('Draft')).toHaveValue('My draft');
    expect(localStorage.getItem('app_last_activity')).toBeNull();
    expect(timeout).not.toHaveBeenCalledWith(expect.any(Function), 60 * 60 * 1000);
    expect(interval).not.toHaveBeenCalledWith(expect.any(Function), 2000);
    mockProduct = { ...mockProduct, currentAccountId: 3, currentProductId: 4 };
    view.rerender(<App />);
    expect(screen.getByLabelText('Draft')).toHaveValue('unsaved'); // scope remount remains
    view.unmount();
    removeLegacyScreenLockState();
    render(<App />); // reload-like remount, not real F5
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  },
);
