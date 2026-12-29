import React from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Sidebar from '../Sidebar';
import { TooltipLayer } from '@/components/ui/TooltipLayer';
import TopNavigation from '../../TopNavigation';
import { authFetch } from '@/lib/api/apiClient';

const mockNavigate = jest.fn();
const mockSetCollapsed = jest.fn();
const mockToggleTheme = jest.fn();
let mockTheme: 'light' | 'dark' = 'dark';
const mockUser = { userId: 7, username: 'Ada', role: 'user' };
const mockProducts = [{ id: 1, name: 'Workspace A' }];
let mockCollapsed = false;
let mockLocale = 'en';
let mockUnread = 0;
let mockHasProducts = true;
let mockPluginAccess = true;
let mockPluginLoading = false;
let mockPath = '/';
let mockExperience = {
  authorizationStatus: 'authorized',
  retryAuthorization: jest.fn(),
  isRestrictedSupportUser: false,
  canAccessSmtpSettings: true,
  canManageMembers: true,
  canAccessBilling: true,
  canAccessDeliveryControl: true,
};

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return {
    ...jest.requireActual('react-router'),
    useNavigate: () => mockNavigate,
    useLocation: () => ({ pathname: mockPath }),
  };
});
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: mockTheme, toggleTheme: mockToggleTheme }) }));
jest.mock('@/features/notifications/components/NotificationBell', () => () => null);
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: jest.fn() }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({
    products: mockProducts,
    currentProduct: 'Workspace A',
    currentProductId: 1,
    hasProducts: mockHasProducts,
  }),
}));
jest.mock('@/context/SidebarContext', () => ({
  useSidebarCollapse: () => ({ isCollapsed: mockCollapsed, setIsCollapsed: mockSetCollapsed }),
}));
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ locale: mockLocale, t: jest.requireActual('@/i18n').getT(mockLocale) }),
}));
jest.mock('@/context/WorkspaceExperienceContext', () => ({ useWorkspaceExperience: () => mockExperience }));
jest.mock('@/features/group-chat/context/ChatActivityContext', () => ({
  useChatActivity: () => ({ unreadCount: mockUnread }),
}));
jest.mock('@/features/entitlements/hooks/useCustomerTicketPluginAccess', () => ({
  useCustomerTicketPluginAccess: () => ({ loading: mockPluginLoading, hasAccess: mockPluginAccess }),
}));
jest.mock('@/config/deployment', () => ({ isEnterpriseDeployment: true }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn(async () => ({ ok: false })) }));
jest.mock('@/features/group-chat/components/presence/AvailabilitySelector', () => ({
  AvailabilitySelector: () => null,
}));
jest.mock('@/features/group-chat/components/presence/AvailabilityDot', () => ({ AvailabilityDot: () => null }));

beforeEach(() => {
  jest.clearAllMocks();
  // Profile loading is unrelated to navigation and should not update test state.
  (authFetch as jest.Mock).mockReturnValue(new Promise(() => {}));
  mockCollapsed = false;
  mockTheme = 'dark';
  mockLocale = 'en';
  mockUnread = 0;
  mockHasProducts = true;
  mockPluginAccess = true;
  mockPluginLoading = false;
  mockPath = '/';
  mockExperience = {
    authorizationStatus: 'authorized',
    retryAuthorization: jest.fn(),
    isRestrictedSupportUser: false,
    canAccessSmtpSettings: true,
    canManageMembers: true,
    canAccessBilling: true,
    canAccessDeliveryControl: true,
  };
});

function nav() {
  return within(screen.getByRole('navigation'));
}

it('groups permitted modules without duplicating routes and keeps tool expansion', () => {
  render(<Sidebar />);
  expect(nav().getByText('Workspace')).toBeInTheDocument();
  const work = nav().getByText('Work Management').parentElement!.parentElement!;
  expect(
    within(work)
      .getAllByRole('button')
      .map(button => button.textContent),
  ).toEqual(['Task Management', 'Backlog', 'Delivery Control']);
  const collaboration = nav().getByText('Collaboration').parentElement!.parentElement!;
  expect(
    within(collaboration)
      .getAllByRole('button')
      .map(button => button.textContent),
  ).toEqual(['Chat', 'Calendar', 'Support Requests']);
  const tools = nav().getByRole('button', { name: 'Tools & Integrations' });
  fireEvent.click(tools);
  expect(tools).toHaveAttribute('aria-expanded', 'true');
  for (const name of ['Time Tracking', 'Todos', 'GitLab', 'Customer Tickets']) {
    expect(nav().getAllByRole('button', { name })).toHaveLength(1);
  }
  fireEvent.click(nav().getByRole('button', { name: 'Time Tracking' }));
  expect(mockNavigate).toHaveBeenCalledWith('/crm/clockwork');
  fireEvent.click(tools);
  expect(nav().queryByRole('button', { name: 'Time Tracking' })).not.toBeInTheDocument();
});

it('preserves restricted support visibility and existing Chat access', () => {
  mockExperience.isRestrictedSupportUser = true;
  mockExperience.canAccessSmtpSettings = false;
  render(<Sidebar />);
  expect(nav().getByRole('button', { name: 'Support Requests' })).toBeInTheDocument();
  expect(nav().getByRole('button', { name: 'Chat' })).toBeInTheDocument();
  expect(nav().getByRole('button', { name: 'Dashboard' })).toBeInTheDocument();
  expect(nav().queryByText('Work Management')).not.toBeInTheDocument();
  fireEvent.click(nav().getByRole('button', { name: 'Tools & Integrations' }));
  expect(nav().getByRole('button', { name: 'Customer Tickets' })).toBeInTheDocument();
  for (const name of ['Task Management', 'Calendar', 'Departments']) {
    expect(nav().queryByRole('button', { name })).not.toBeInTheDocument();
  }
});

it('preserves permission, plugin and product-only gates', () => {
  mockPluginAccess = false;
  mockExperience.canAccessSmtpSettings = false;
  mockExperience.canAccessDeliveryControl = false;
  const view = render(<Sidebar />);
  fireEvent.click(nav().getByRole('button', { name: 'Tools & Integrations' }));
  for (const name of ['Delivery Control', 'Customer Tickets', 'User Management']) {
    expect(nav().queryByRole('button', { name })).not.toBeInTheDocument();
  }
  mockHasProducts = false;
  view.rerender(<Sidebar />);
  expect(nav().getAllByRole('button')).toHaveLength(1);
  expect(nav().getByRole('button', { name: 'Product Management' })).toBeInTheDocument();
});

it('uses live unread state in both modes, hides zero and caps the visual badge', () => {
  mockCollapsed = true;
  const view = render(<Sidebar />);
  expect(within(nav().getByRole('button', { name: 'Chat' })).queryByText('0')).not.toBeInTheDocument();
  mockUnread = 123;
  view.rerender(<Sidebar />);
  expect(within(nav().getByRole('button', { name: 'Chat, 123 unread messages' })).getByText('99+')).toBeInTheDocument();
  mockUnread = 2;
  mockCollapsed = false;
  view.rerender(<Sidebar />);
  expect(within(nav().getByRole('button', { name: 'Chat, 2 unread messages' })).getByText('2')).toBeInTheDocument();
});

it('opens localized portaled tooltips on keyboard focus and dismisses with Escape', async () => {
  mockCollapsed = true;
  mockLocale = 'tr';
  const rect = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 8,
    y: 120,
    top: 120,
    bottom: 160,
    left: 8,
    right: 48,
    width: 40,
    height: 40,
    toJSON: () => ({}),
  });
  try {
    render(
      <>
        <TooltipLayer />
        <Sidebar />
      </>,
    );
    userEvent.tab(); // Product switcher
    userEvent.tab(); // Dashboard
    userEvent.tab(); // Task Management
    const task = nav().getByRole('button', { name: 'Görev yönetimi' });
    expect(task).toHaveFocus();
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Görev yönetimi');
    // The tooltip repeats the button's accessible name, so it is not linked as a description (no double announcement).
    expect(task).not.toHaveAttribute('aria-describedby');
    expect(screen.getByRole('navigation')).not.toContainElement(tooltip);
    userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
  } finally {
    rect.mockRestore();
  }
});

it('keeps mobile labels expanded even when desktop is collapsed and closes on navigation', () => {
  mockCollapsed = true;
  mockLocale = 'tr';
  const onClose = jest.fn();
  render(<Sidebar mode="mobile-overlay" open onClose={onClose} />);
  expect(nav().getByText('İş yönetimi')).toBeInTheDocument();
  const task = nav().getByRole('button', { name: 'Görev yönetimi' });
  expect(task).toHaveTextContent('Görev yönetimi');
  fireEvent.click(task);
  expect(mockNavigate).toHaveBeenCalledWith('/crm/task-management');
  expect(onClose).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
});

it('opens tooltips on hover, suppresses them for the product overlay and expanded navigation', async () => {
  mockCollapsed = true;
  const rect = jest.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    x: 8,
    y: 120,
    top: 120,
    bottom: 160,
    left: 8,
    right: 48,
    width: 40,
    height: 40,
    toJSON: () => ({}),
  });
  try {
    const view = render(
      <>
        <TooltipLayer />
        <Sidebar />
      </>,
    );
    const chat = nav().getByRole('button', { name: 'Chat' });
    fireEvent.mouseOver(chat);
    expect(await screen.findByRole('tooltip')).toHaveTextContent('Chat');
    fireEvent.click(screen.getByRole('button', { name: 'Switch product' }));
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    fireEvent.mouseLeave(chat);
    fireEvent.click(screen.getByRole('button', { name: 'Switch product' }));
    mockCollapsed = false;
    view.rerender(
      <>
        <TooltipLayer />
        <Sidebar />
      </>,
    );
    fireEvent.mouseOver(nav().getByRole('button', { name: 'Task Management' }));
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
  } finally {
    rect.mockRestore();
  }
});

it('preserves active route indicators for nested task routes', () => {
  mockPath = '/crm/products/1/tasks/42';
  render(<Sidebar />);
  expect(nav().getByRole('button', { name: 'Task Management' })).toHaveAttribute('aria-current', 'page');
  expect(nav().getByRole('button', { name: 'Dashboard' })).not.toHaveAttribute('aria-current');
});

it.each(['initializing', 'loading', 'unauthorized', 'error'])(
  'never renders permission-dependent labels, icons or navigation during %s',
  status => {
    mockExperience.authorizationStatus = status;
    mockExperience.isRestrictedSupportUser = false; // Unknown restriction is not an allow decision.
    const view = render(<Sidebar />);
    expect(nav().queryAllByRole('button')).toHaveLength(status === 'error' || status === 'unauthorized' ? 1 : 0);
    for (const label of ['Task Management', 'Backlog', 'Delivery Control', 'Departments', 'Chat', 'Dashboard'])
      expect(nav().queryByText(label)).not.toBeInTheDocument();
    expect(screen.queryByText('Work Management')).not.toBeInTheDocument();
    mockCollapsed = true;
    view.rerender(<Sidebar />);
    expect(nav().queryByRole('button', { name: 'Task Management' })).not.toBeInTheDocument();
    view.rerender(<Sidebar mode="mobile-overlay" open />);
    expect(nav().queryByText('Task Management')).not.toBeInTheDocument();
  },
);

it('product revalidation removes old role menus immediately and Other resolves to existing support/chat policy', () => {
  const view = render(<Sidebar />);
  expect(nav().getByText('Task Management')).toBeInTheDocument();
  mockExperience.authorizationStatus = 'loading';
  view.rerender(<Sidebar />);
  expect(nav().queryByText('Task Management')).not.toBeInTheDocument();
  mockExperience.authorizationStatus = 'authorized';
  mockExperience.isRestrictedSupportUser = true;
  mockExperience.canAccessSmtpSettings = false;
  view.rerender(<Sidebar />);
  expect(nav().getByRole('button', { name: 'Chat' })).toBeInTheDocument();
  expect(nav().getByRole('button', { name: 'Support Requests' })).toBeInTheDocument();
  expect(nav().queryByText('Task Management')).not.toBeInTheDocument();
  expect(nav().queryByText('Backlog')).not.toBeInTheDocument();
});

it('permission errors offer a local retry without exposing module links', () => {
  mockExperience.authorizationStatus = 'error';
  render(<Sidebar />);
  fireEvent.click(nav().getByRole('button', { name: 'Retry navigation permissions' }));
  expect(mockExperience.retryAuthorization).toHaveBeenCalledTimes(1);
  expect(nav().queryByText('Task Management')).not.toBeInTheDocument();
});

it('does not expose cached plugin grants during their own revalidation', () => {
  mockPluginLoading = true;
  render(<Sidebar />);
  fireEvent.click(nav().getByRole('button', { name: 'Tools & Integrations' }));
  for (const name of ['Customer Tickets']) expect(nav().queryByRole('button', { name })).not.toBeInTheDocument();
  expect(nav().getByRole('button', { name: 'Task Management' })).toBeInTheDocument();
});

it.each(['light', 'dark'] as const)('desktop theme toggle has an accessible icon with no visible label: %s', theme => {
  mockTheme = theme;
  render(<TopNavigation mobileSidebarOpen={false} onMenuOpen={jest.fn()} onSearchOpen={jest.fn()} />);
  const button = screen.getByRole('button', {
    name: jest.requireActual('@/i18n').getT('en')('topNavigation.toggleTheme'),
  });
  expect(button.textContent).toBe('');
  expect(button.querySelector('svg')).not.toBeNull();
  expect(button).toHaveAttribute('aria-pressed', String(theme === 'dark'));
  fireEvent.click(button);
  expect(mockToggleTheme).toHaveBeenCalledTimes(1);
});

it.each([
  { theme: 'dark', locale: 'en', label: 'Switch to light mode' },
  { theme: 'light', locale: 'en', label: 'Switch to dark mode' },
  { theme: 'dark', locale: 'tr', label: 'Açık moda geç' },
  { theme: 'light', locale: 'tr', label: 'Koyu moda geç' },
] as const)('mobile theme switch is a localized segmented control: $theme/$locale', ({ theme, locale, label }) => {
  mockTheme = theme;
  mockLocale = locale;
  render(<Sidebar mode="mobile-overlay" open />);
  const other = screen.getByRole('button', { name: label });
  expect(other).toHaveAttribute('aria-pressed', 'false');
  expect(other.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  const current = within(other.parentElement!)
    .getAllByRole('button')
    .find(button => button !== other)!;
  expect(current).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(current);
  expect(mockToggleTheme).not.toHaveBeenCalled();
  fireEvent.click(other);
  expect(mockToggleTheme).toHaveBeenCalledTimes(1);
});
