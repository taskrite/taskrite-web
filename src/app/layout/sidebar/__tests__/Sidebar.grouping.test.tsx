import React from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import Sidebar from '../Sidebar';
import { getT } from '@/i18n';
import { authFetch } from '@/lib/api/apiClient';

const mockNavigate = jest.fn();
let mockLocale: 'tr' | 'en' = 'en';
let mockTheme: 'light' | 'dark' = 'dark';
let mockCollapsed = false;
let mockHasProducts = true;
let mockInstanceAccess = true;
let mockPluginLoading = false;
let mockPluginAccess = true;
let mockPath = '/crm/task-management';
const mockProducts = [{ id: 1, name: 'Synthetic workspace' }];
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
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: { userId: 7, username: 'Synthetic', role: 'user' } }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: mockTheme, toggleTheme: jest.fn() }) }));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: jest.fn() }) }));
jest.mock('@/context/ProductContext', () => ({
  useProduct: () => ({
    products: mockProducts,
    currentProduct: 'Synthetic workspace',
    currentProductId: mockHasProducts ? 1 : null,
    hasProducts: mockHasProducts,
  }),
}));
jest.mock('@/context/SidebarContext', () => ({
  useSidebarCollapse: () => ({ isCollapsed: mockCollapsed, setIsCollapsed: jest.fn() }),
}));
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ locale: mockLocale, t: jest.requireActual('@/i18n').getT(mockLocale) }),
}));
jest.mock('@/context/WorkspaceExperienceContext', () => ({ useWorkspaceExperience: () => mockExperience }));
jest.mock('@/features/group-chat/context/ChatActivityContext', () => ({ useChatActivity: () => ({ unreadCount: 0 }) }));
jest.mock('@/features/entitlements/hooks/useCustomerTicketPluginAccess', () => ({
  useCustomerTicketPluginAccess: () => ({ loading: mockPluginLoading, hasAccess: mockPluginAccess }),
}));
jest.mock('@/hooks/useEnterpriseUserManagementAccess', () => ({
  useEnterpriseUserManagementAccess: () => ({ loading: false, hasAccess: mockInstanceAccess }),
}));
jest.mock('@/config/deployment', () => ({ isEnterpriseDeployment: true, isSaaSDeployment: false }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/features/group-chat/components/presence/AvailabilitySelector', () => ({
  AvailabilitySelector: () => null,
}));
jest.mock('@/features/group-chat/components/presence/AvailabilityDot', () => ({ AvailabilityDot: () => null }));

beforeEach(() => {
  jest.clearAllMocks();
  (authFetch as jest.Mock).mockReturnValue(new Promise(() => {}));
  mockLocale = 'en';
  mockTheme = 'dark';
  mockCollapsed = false;
  mockHasProducts = true;
  mockInstanceAccess = true;
  mockPluginLoading = false;
  mockPluginAccess = true;
  mockPath = '/crm/task-management';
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

function navigation() {
  return within(screen.getByRole('navigation'));
}
function labels(keys: string[]) {
  return keys.map(key => getT(mockLocale)(`sidebar.${key}`));
}
function expandAndRead() {
  const toggle = navigation().queryByRole('button', { name: getT(mockLocale)('sidebar.sections.tools') });
  if (toggle?.getAttribute('aria-expanded') === 'false') fireEvent.click(toggle);
  return navigation()
    .getAllByRole('button')
    .filter(button => button !== toggle)
    .map(button => button.getAttribute('aria-label') || button.textContent);
}
const allItems = [
  'dashboard',
  'taskManagement',
  'taskBacklog',
  'deliveryControl',
  'groupChat',
  'calendar',
  'supportRequests',
  'clockwork',
  'todos',
  'gitlab',
  'customerTicketReporting',
  'productManagement',
  'departments',
  'systemUserManagement',
];
const appearances = (['tr', 'en'] as const).flatMap(locale =>
  (['light', 'dark'] as const).flatMap(theme =>
    (['expanded', 'collapsed', 'mobile'] as const).map(mode => ({ locale, theme, mode })),
  ),
);

test.each(appearances)(
  'preserves item order, uniqueness and navigation in $locale/$theme/$mode',
  ({ locale, theme, mode }) => {
    mockLocale = locale;
    mockTheme = theme;
    mockCollapsed = mode === 'collapsed';
    const close = jest.fn();
    render(<Sidebar mode={mode === 'mobile' ? 'mobile-overlay' : 'desktop'} open onClose={close} />);
    const names = expandAndRead();
    expect(names).toEqual(labels(allItems));
    expect(new Set(names).size).toBe(names.length);
    const timer = navigation().getByRole('button', { name: getT(locale)('sidebar.clockwork') });
    timer.focus();
    expect(timer).toHaveFocus();
    fireEvent.click(timer);
    expect(mockNavigate).toHaveBeenCalledWith('/crm/clockwork');
    expect(close).toHaveBeenCalledTimes(mode === 'mobile' ? 1 : 0);
  },
);

test.each(['tr', 'en'] as const)('restricted support keeps only its existing groups: %s', locale => {
  mockInstanceAccess = false;
  mockLocale = locale;
  mockExperience.isRestrictedSupportUser = true;
  mockExperience.canAccessSmtpSettings = false;
  render(<Sidebar />);
  expect(expandAndRead()).toEqual(
    labels(['dashboard', 'groupChat', 'supportRequests', 'customerTicketReporting', 'productManagement']),
  );
});

test('a product CTO receives no instance navigation without an explicit grant', () => {
  mockInstanceAccess = false;
  render(<Sidebar />);
  expect(
    navigation().queryByRole('button', { name: getT('en')('sidebar.systemUserManagement') }),
  ).not.toBeInTheDocument();
});

test('an explicit instance administrator can reach user management without product authorization', () => {
  mockHasProducts = false;
  mockExperience.authorizationStatus = 'unauthorized';
  render(<Sidebar />);
  expect(navigation().getByRole('button', { name: getT('en')('sidebar.systemUserManagement') })).toBeInTheDocument();
});

test.each(['tr', 'en'] as const)('product-only mode has no work/application routes: %s', locale => {
  mockLocale = locale;
  mockHasProducts = false;
  mockInstanceAccess = false;
  render(<Sidebar />);
  expect(expandAndRead()).toEqual(labels(['productManagement']));
});

test.each(['loading', 'error', 'unauthorized'])('does not emit a menu while authorization is %s', status => {
  mockInstanceAccess = false;
  mockExperience.authorizationStatus = status;
  render(<Sidebar />);
  for (const name of labels(allItems)) expect(navigation().queryByRole('button', { name })).not.toBeInTheDocument();
});

test('plugin loading and later denial cannot inject gated items into a fallback group', () => {
  mockPluginLoading = true;
  const view = render(<Sidebar />);
  const gated = labels(['customerTicketReporting']);
  expandAndRead();
  for (const name of gated) expect(navigation().queryByRole('button', { name })).not.toBeInTheDocument();
  mockPluginLoading = false;
  mockPluginAccess = false;
  view.rerender(<Sidebar />);
  for (const name of gated) expect(navigation().queryByRole('button', { name })).not.toBeInTheDocument();
  mockPluginAccess = true;
  view.rerender(<Sidebar />);
  for (const name of gated) expect(navigation().getAllByRole('button', { name })).toHaveLength(1);
});

test.each(['tr', 'en'] as const)('nested task route remains active and current app route expands tools: %s', locale => {
  mockLocale = locale;
  mockPath = '/crm/products/1/tasks/99';
  const view = render(<Sidebar />);
  expect(navigation().getByRole('button', { name: getT(locale)('sidebar.taskManagement') })).toHaveAttribute(
    'aria-current',
    'page',
  );
  mockPath = '/crm/clockwork';
  view.rerender(<Sidebar />);
  expect(navigation().getByRole('button', { name: getT(locale)('sidebar.sections.tools') })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  expect(navigation().getByRole('button', { name: getT(locale)('sidebar.clockwork') })).toHaveAttribute(
    'aria-current',
    'page',
  );
});

test('mobile Escape and unmount preserve the navigation/scroll cleanup boundary', () => {
  const close = jest.fn(),
    previousOverflow = document.body.style.overflow;
  const view = render(<Sidebar mode="mobile-overlay" open onClose={close} />);
  expect(document.body.style.overflow).toBe('hidden');
  const task = navigation().getByRole('button', { name: 'Task Management' });
  task.focus();
  fireEvent.keyDown(task, { key: 'Escape' });
  expect(close).toHaveBeenCalledTimes(1);
  view.unmount();
  expect(document.body.style.overflow).toBe(previousOverflow);
});
