import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from '../Sidebar';
import { WorkspaceExperienceProvider, useWorkspaceExperience } from '@/context/WorkspaceExperienceContext';
import { RestrictedSupportRedirect, SupportLandingRoute } from '@/app/routes/routeGuards';
import { authFetch } from '@/lib/api/apiClient';
import { FALLBACK_PRODUCT_ROLES } from '@/config/productRoles';
import { resetSessionScope } from '@/lib/auth/sessionScope';
import { notifyWorkspaceAuthorizationChanged } from '@/lib/auth/workspaceAuthorizationEvents';

let mockAuth: any;
let mockProduct: any;
let mockCollapsed = false;
const taskMount = jest.fn();
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/context/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockProduct }));
jest.mock('@/context/SidebarContext', () => ({
  useSidebarCollapse: () => ({ isCollapsed: mockCollapsed, setIsCollapsed: jest.fn() }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'dark' }) }));
jest.mock('@/context/LanguageContext', () => ({
  useI18n: () => ({ locale: 'en', t: jest.requireActual('@/i18n').getT('en') }),
}));
jest.mock('@/context/NotificationContext', () => ({ useNotification: () => ({ addNotification: jest.fn() }) }));
jest.mock('@/features/group-chat/context/ChatActivityContext', () => ({ useChatActivity: () => ({ unreadCount: 0 }) }));
jest.mock('@/features/group-chat/components/presence/AvailabilitySelector', () => ({
  AvailabilitySelector: () => null,
}));
jest.mock('@/features/group-chat/components/presence/AvailabilityDot', () => ({ AvailabilityDot: () => null }));
jest.mock('@/features/entitlements/hooks/useCustomerTicketPluginAccess', () => ({
  useCustomerTicketPluginAccess: () => ({ loading: false, hasAccess: false }),
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/app/routes/routeConfig', () => ({ DashboardV2: () => <div>Scoped dashboard content</div> }));

const ok = (data: any) => ({ ok: true, status: 200, json: async () => data });
let role = 'Other';
let permissions: () => Promise<any>;
let catalog: () => Promise<any>;
beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  mockCollapsed = false;
  role = 'Other';
  mockAuth = { user: { userId: 7, username: 'Synthetic', role: 'user' }, authStatus: 'authenticated' };
  mockProduct = {
    currentProductId: 1,
    currentAccountId: 10,
    currentProduct: 'Test',
    hasProducts: true,
    products: [{ id: 1, name: 'Test' }],
    isLoading: false,
    accountsLoading: false,
    validationRevision: 0,
    loadError: null,
    accountsError: false,
    refreshProducts: jest.fn(),
    refreshAccounts: jest.fn(),
  };
  permissions = async () => ok({ canAccessDeliveryControl: false });
  catalog = async () => ok(FALLBACK_PRODUCT_ROLES);
  (authFetch as jest.Mock).mockImplementation(async (url: string) => {
    if (url.endsWith('/products/roles')) return catalog();
    if (url.includes('/user/role/')) return ok({ role });
    if (url.endsWith('/permissions')) return permissions();
    if (url.includes('user-department')) return ok({ found: false });
    return ok({ found: false });
  });
});
function State() {
  const value = useWorkspaceExperience();
  return <output data-testid="authorization">{value.authorizationStatus}</output>;
}
function TaskProbe() {
  React.useEffect(() => {
    taskMount();
    void authFetch('http://127.0.0.1:1/api/Tasks?productId=1');
  }, []);
  return <div>Private task page</div>;
}
function Tree({ direct = false, onCommit = () => {} }: { direct?: boolean; onCommit?: () => void }) {
  return (
    <WorkspaceExperienceProvider>
      <MemoryRouter initialEntries={['/crm/task-management']}>
        <State />
        <React.Profiler id="sidebar" onRender={onCommit}>
          <Sidebar />
        </React.Profiler>
        {direct && (
          <Routes>
            <Route
              path="/crm/task-management"
              element={
                <RestrictedSupportRedirect>
                  <TaskProbe />
                </RestrictedSupportRedirect>
              }
            />
            <Route path="/crm/support-tickets" element={<div>Support landing</div>} />
          </Routes>
        )}
      </MemoryRouter>
    </WorkspaceExperienceProvider>
  );
}
async function settled(status = 'authorized') {
  await waitFor(() => expect(screen.getByTestId('authorization')).toHaveTextContent(status));
}
const noTasks = () => {
  for (const label of ['Task Management', 'Backlog', 'Delivery Control'])
    expect(screen.queryByText(label)).not.toBeInTheDocument();
};

test('sidebar logout waits for cleanup and replaces the protected history entry with login', async () => {
  let finish!: () => void;
  mockAuth.logout = jest.fn(
    () =>
      new Promise<void>(resolve => {
        finish = resolve;
      }),
  );
  const close = jest.fn();
  function LocationProbe() {
    const location = useLocation(),
      navigate = useNavigate();
    return (
      <>
        <output data-testid="location">{location.pathname}</output>
        <button onClick={() => navigate(-1)}>Back</button>
      </>
    );
  }
  render(
    <WorkspaceExperienceProvider>
      <MemoryRouter initialEntries={['/previous', '/crm/task-management']} initialIndex={1}>
        <State />
        <Sidebar mode="mobile-overlay" open onClose={close} />
        <LocationProbe />
      </MemoryRouter>
    </WorkspaceExperienceProvider>,
  );
  await settled();
  fireEvent.click(screen.getByRole('button', { name: 'Synthetic' }));
  fireEvent.click(screen.getByRole('button', { name: /Log ?out|Sign out/i }));
  expect(mockAuth.logout).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('location')).toHaveTextContent('/crm/task-management');
  expect(close).not.toHaveBeenCalled();
  await act(async () => {
    finish();
  });
  expect(screen.getByTestId('location')).toHaveTextContent('/login');
  expect(close).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByTestId('location')).toHaveTextContent('/previous');
});

test.each([false, true])(
  'Other fresh mount never commits task navigation while permission response is delayed, collapsed=%s',
  async collapsed => {
    mockCollapsed = collapsed;
    let resolve!: (value: any) => void;
    permissions = () =>
      new Promise(done => {
        resolve = done;
      });
    const commits: string[] = [];
    render(<Tree direct onCommit={() => commits.push(document.querySelector('nav')?.textContent ?? '')} />);
    noTasks();
    expect(taskMount).not.toHaveBeenCalled();
    await waitFor(() => expect(resolve).toBeDefined());
    noTasks();
    await act(async () => resolve(ok({ canAccessDeliveryControl: false })));
    await settled();
    expect(screen.getByText('Support landing')).toBeInTheDocument();
    expect(taskMount).not.toHaveBeenCalled();
    noTasks();
    expect((authFetch as jest.Mock).mock.calls.some(([url]) => url.includes('/api/Tasks?'))).toBe(false);
    expect(commits.every(text => !text.includes('Task Management') && !text.includes('Backlog'))).toBe(true);
    expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument();
  },
);

test.each([403, 500])('permission HTTP %s remains closed and supports explicit retry', async status => {
  permissions = async () => ({ ok: false, status });
  render(<Tree />);
  await settled(status === 403 ? 'unauthorized' : 'error');
  noTasks();
  permissions = async () => ok({ canAccessDeliveryControl: false });
  fireEvent.click(screen.getByRole('button', { name: 'Retry navigation permissions' }));
  noTasks();
  await settled();
});

test('catalog failure cannot use static admin/developer fallback', async () => {
  role = 'CTO';
  catalog = async () => ({ ok: false, status: 500 });
  render(<Tree />);
  noTasks();
  await settled('error');
  noTasks();
  expect(screen.queryByRole('button', { name: 'Departments' })).not.toBeInTheDocument();
});

test('unknown role does not normalize into an authorized developer', async () => {
  role = 'Unrecognized role';
  render(<Tree />);
  await settled('error');
  noTasks();
});

test('verified administrator is admitted only after all authorization responses', async () => {
  role = 'CTO';
  let resolve!: (value: any) => void;
  permissions = () =>
    new Promise(done => {
      resolve = done;
    });
  render(<Tree direct />);
  noTasks();
  await waitFor(() => expect(resolve).toBeDefined());
  await act(async () => resolve(ok({ canAccessDeliveryControl: true })));
  await settled();
  expect(screen.getByRole('button', { name: 'Task Management' })).toBeInTheDocument();
  expect(taskMount).toHaveBeenCalledTimes(1);
});

test.each(['product', 'account', 'identity', 'refresh', 'session-reset', 'revoke', 'reconnect'] as const)(
  '%s invalidation cannot reuse the old admitted role',
  async change => {
    role = 'CTO';
    const view = render(<Tree />);
    await settled();
    expect(screen.getByRole('button', { name: 'Task Management' })).toBeInTheDocument();
    role = 'Other';
    let resolve!: (value: any) => void;
    permissions = () =>
      new Promise(done => {
        resolve = done;
      });
    act(() => {
      if (change === 'product') mockProduct = { ...mockProduct, currentProductId: 2 };
      if (change === 'account') mockProduct = { ...mockProduct, currentAccountId: 20 };
      if (change === 'identity') mockAuth = { ...mockAuth, user: { ...mockAuth.user, userId: 8 } };
      if (change === 'refresh') mockAuth = { ...mockAuth, user: { ...mockAuth.user } };
      if (change === 'session-reset') resetSessionScope();
      if (change === 'revoke') notifyWorkspaceAuthorizationChanged(1);
      if (change === 'reconnect') notifyWorkspaceAuthorizationChanged();
      view.rerender(<Tree />);
    });
    noTasks();
    await waitFor(() => expect(resolve).toBeDefined());
    await act(async () => resolve(ok({ canAccessDeliveryControl: false })));
    await settled();
    noTasks();
  },
);

test('auth hydration and logout never render privileged menu items', async () => {
  role = 'CTO';
  mockAuth = { user: null, authStatus: 'loading' };
  const view = render(<Tree />);
  noTasks();
  expect(authFetch).not.toHaveBeenCalled(); // Sidebar profile read also waits for a user.
  mockAuth = { user: { userId: 7, username: 'Synthetic', role: 'user' }, authStatus: 'authenticated' };
  view.rerender(<Tree />);
  await settled();
  mockAuth = { user: null, authStatus: 'unauthenticated' };
  view.rerender(<Tree />);
  noTasks();
});

test('late permission result from old product cannot overwrite Other in the new product', async () => {
  role = 'CTO';
  let resolveOld!: (value: any) => void;
  permissions = () =>
    new Promise(done => {
      resolveOld = done;
    });
  const view = render(<Tree />);
  await waitFor(() => expect(resolveOld).toBeDefined());
  role = 'Other';
  permissions = async () => ok({ canAccessDeliveryControl: false });
  mockProduct = { ...mockProduct, currentProductId: 2 };
  view.rerender(<Tree />);
  await settled();
  await act(async () => resolveOld(ok({ canAccessDeliveryControl: true })));
  noTasks();
});

test('catalog hydration is an authorization prerequisite even for an administrator', async () => {
  role = 'CTO';
  let resolve!: (value: any) => void;
  catalog = () =>
    new Promise(done => {
      resolve = done;
    });
  render(<Tree />);
  noTasks();
  await waitFor(() => expect(resolve).toBeDefined());
  noTasks();
  await act(async () => resolve(ok(FALLBACK_PRODUCT_ROLES)));
  await settled();
  expect(screen.getByRole('button', { name: 'Task Management' })).toBeInTheDocument();
});

test('Other restriction uses its stable catalog key, not its localized name', async () => {
  role = 'Diğer';
  catalog = async () =>
    ok(
      FALLBACK_PRODUCT_ROLES.map(item =>
        item.key === 'other' ? { ...item, name: 'Diğer', label: 'Diğer', value: 'Diğer' } : item,
      ),
    );
  render(<Tree direct />);
  await settled();
  noTasks();
  expect(taskMount).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument();
});

test('logout closes a previously admitted route as well as its navigation', async () => {
  role = 'CTO';
  const view = render(<Tree direct />);
  await settled();
  expect(screen.getByText('Private task page')).toBeInTheDocument();
  mockAuth = { user: null, authStatus: 'unauthenticated' };
  view.rerender(<Tree direct />);
  noTasks();
  expect(screen.queryByText('Private task page')).not.toBeInTheDocument();
});

test('Other gets Dashboard alongside Chat only after authorization, while task navigation stays absent', async () => {
  let resolve!: (value: any) => void;
  permissions = () =>
    new Promise(done => {
      resolve = done;
    });
  render(
    <WorkspaceExperienceProvider>
      <MemoryRouter>
        <State />
        <Sidebar />
        <SupportLandingRoute />
      </MemoryRouter>
    </WorkspaceExperienceProvider>,
  );
  expect(screen.queryByRole('button', { name: 'Dashboard' })).not.toBeInTheDocument();
  expect(screen.queryByText('Scoped dashboard content')).not.toBeInTheDocument();
  await waitFor(() => expect(resolve).toBeDefined());
  await act(async () => resolve(ok({ canAccessDeliveryControl: false })));
  await settled();
  expect(screen.getByRole('button', { name: 'Dashboard' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Chat' })).toBeInTheDocument();
  expect(screen.getByText('Scoped dashboard content')).toBeInTheDocument();
  noTasks();
});
