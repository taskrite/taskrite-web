import { AppDialogProvider } from '@/context/AppDialogContext';
import React from 'react';
import { createPortal } from 'react-dom';
import { act, fireEvent, render as baseRender, screen, within, waitFor } from '@testing-library/react';
import type { BillingOverview } from '@/features/billing/types';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { ProductProvider, useProduct } from '@/context/ProductContext';
import { WorkspaceExperienceProvider } from '@/context/WorkspaceExperienceContext';
import { ProductDirectoryRoute } from '@/app/routes/directoryRoutes';
import { RestrictedSupportRedirect, SupportLandingRoute, RequireAuth } from '@/app/routes/routeGuards';
import ProductGuard from '@/app/routes/ProductGuard';
import { authFetch } from '@/lib/api/apiClient';
import { notifyWorkspaceAuthorizationChanged } from '@/lib/auth/workspaceAuthorizationEvents';
jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => ({ connection: null, isConnected: false }) }));

let mockAuthUser: { userId: number; username: string; role: string; email: string } | null = {
  userId: 7,
  username: 'Synthetic',
  role: 'admin',
  email: 'synthetic@example.test',
};
let mockProductPageMounts = 0;
let mockGuardedChildMounts = 0;
let mockBillingOverview: BillingOverview | null = null;
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/app/routes/routeConfig', () => {
  const React = jest.requireActual('react');
  const ActualPage = jest.requireActual('../ProductManagement').default;
  return {
    ProductManagement: () => {
      React.useEffect(() => {
        mockProductPageMounts++;
      }, []);
      return <ActualPage />;
    },
    DashboardV2: () => {
      React.useEffect(() => {
        mockGuardedChildMounts++;
      }, []);
      return <span>Protected content</span>;
    },
  };
});
jest.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: mockAuthUser, authStatus: mockAuthUser ? 'authenticated' : 'unauthenticated' }),
}));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => {
  const t = jest.requireActual('@/i18n').getT('en');
  return { useI18n: () => ({ locale: 'en', t }) };
});
jest.mock('@/context/NotificationContext', () => {
  const addNotification = jest.fn();
  return { useNotification: () => ({ addNotification }) };
});
jest.mock('@/hooks/useProductRoles', () => {
  const value = {
    roles: [],
    options: [
      { value: 'Software Developer', label: 'Software Developer' },
      { value: 'Product Owner', label: 'Product Owner' },
    ],
    isLoading: false,
  };
  return { ...jest.requireActual('@/hooks/useProductRoles'), useProductRoles: () => value };
});
jest.mock('@/features/billing/hooks/useBillingOverview', () => {
  const actual = jest.requireActual('@/features/billing/hooks/useBillingOverview');
  const refresh = jest.fn();
  return {
    useBillingOverview: () => ({ overview: mockBillingOverview, refresh }),
    findBillingUsage: actual.findBillingUsage,
    isUsageAtLimit: actual.isUsageAtLimit,
  };
});
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

const fetchMock = authFetch as jest.Mock;
const product = {
  id: 9,
  name: 'Synthetic Product',
  accountId: 10,
  managerUserId: 7,
  managerUserName: 'Synthetic',
  status: 1,
  teamCount: 1,
};
const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data });
function State() {
  const p = useProduct();
  const location = useLocation();
  return (
    <>
      <output data-testid="scope">
        {JSON.stringify({
          account: p.currentAccountId,
          product: p.currentProductId,
          loading: p.isLoading,
          accountsLoading: p.accountsLoading,
          path: location.pathname,
        })}
      </output>
      <button
        onClick={() => {
          void p.refreshProducts();
          void p.refreshAccounts();
        }}
      >
        Refresh workspace manually
      </button>
    </>
  );
}
function DraftPage() {
  const [draft, setDraft] = React.useState('unsaved');
  const [creating, setCreating] = React.useState(false);
  const p = useProduct();
  React.useEffect(() => {
    mockGuardedChildMounts++;
  }, []);
  return (
    <>
      <State />
      <input aria-label="Task draft" value={draft} onChange={event => setDraft(event.target.value)} />
      <button onClick={() => setCreating(true)}>Create task</button>
      {creating &&
        createPortal(
          <div role="dialog" aria-label="Create task">
            <input aria-label="New task title" />
          </div>,
          document.body,
        )}
      <button onClick={() => p.setCurrentAccount(20)}>Switch company</button>
    </>
  );
}
function protectedTree() {
  return (
    <ProductProvider>
      <WorkspaceExperienceProvider>
        <MemoryRouter initialEntries={['/task']}>
          <Routes>
            <Route
              path="/task"
              element={
                <RequireAuth>
                  <RestrictedSupportRedirect>
                    <ProductGuard>
                      <DraftPage />
                    </ProductGuard>
                  </RestrictedSupportRedirect>
                </RequireAuth>
              }
            />
            <Route path="/login" element={<h1>Signed out</h1>} />
          </Routes>
        </MemoryRouter>
      </WorkspaceExperienceProvider>
    </ProductProvider>
  );
}
function tree(path = '/crm/products/9') {
  const page = <ProductDirectoryRoute />;
  return (
    <ProductProvider>
      <WorkspaceExperienceProvider>
        <MemoryRouter initialEntries={[path]}>
          <State />
          <Routes>
            <Route path="/crm/products/:productId" element={page} />
            <Route path="/crm/products" element={page} />
          </Routes>
        </MemoryRouter>
      </WorkspaceExperienceProvider>
    </ProductProvider>
  );
}
function counts(offset = 0) {
  const result: Record<string, number> = {};
  fetchMock.mock.calls.slice(offset).forEach(([url]) => {
    const u = new URL(url);
    const key = u.pathname + u.search;
    result[key] = (result[key] || 0) + 1;
  });
  return result;
}
function tabVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: state });
  document.dispatchEvent(new Event('visibilitychange'));
}
function returnFromTab() {
  tabVisibility('hidden');
  tabVisibility('visible');
  window.dispatchEvent(new Event('focus'));
}
beforeEach(() => {
  mockBillingOverview = null;
  tabVisibility('visible');
  mockProductPageMounts = 0;
  mockGuardedChildMounts = 0;
  mockAuthUser = { userId: 7, username: 'Synthetic', role: 'admin', email: 'synthetic@example.test' };
  localStorage.clear();
  sessionStorage.clear();
  fetchMock.mockReset().mockImplementation(async (url: string, options?: any) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/card-summaries')) {
      const body = JSON.parse(options.body);
      return ok({
        accountId: body.accountId,
        items: body.productIds.map((id: number) => ({
          productId: id,
          pendingInvitations: 0,
          invitationsLoaded: true,
          gitlabConnections: 0,
          activeGitlabConnections: 0,
          gitlabLoaded: true,
          gitlabProjectNames: [],
        })),
      });
    }
    if (path.endsWith('/workspace-accounts'))
      return ok({ accounts: [{ id: 10, name: 'Synthetic Company', role: 'owner' }], canCreateCompany: false });
    if (path.endsWith('/products')) return ok({ products: [product], total: 1 });
    if (path.endsWith('/products/roles')) return ok(jest.requireActual('@/config/productRoles').FALLBACK_PRODUCT_ROLES);
    if (path.endsWith('/team')) return ok({ members: [] });
    if (path.endsWith('/gitlab/config')) return { ok: true, status: 204, json: async () => null };
    if (path.includes('/user/role/')) return ok({ role: 'owner' });
    if (path.endsWith('/permissions')) return ok({ canAccessDeliveryControl: true });
    return ok({ found: false, invitations: [] });
  });
});
afterEach(() => {
  jest.useRealTimers();
  delete (document as any).visibilityState;
});

test.each([5, 30, 300])('tab return after %i virtual seconds does not reload the workspace', async seconds => {
  jest.useFakeTimers();
  const view = render(tree());
  await act(async () => {});
  expect(screen.getByRole('heading', { name: 'Synthetic Product' })).toBeInTheDocument();
  const offset = fetchMock.mock.calls.length,
    beforeMounts = mockProductPageMounts;
  await act(async () => {
    tabVisibility('hidden');
    jest.advanceTimersByTime(seconds * 1000);
  });
  expect(fetchMock.mock.calls.length).toBe(offset);
  await act(async () => {
    tabVisibility('visible');
    window.dispatchEvent(new Event('focus'));
  });
  const requests = counts(offset);
  console.log(
    'TR_PERF_PRODUCT_FOCUS',
    JSON.stringify({
      virtualSeconds: seconds,
      requests,
      total: fetchMock.mock.calls.length - offset,
      newMounts: mockProductPageMounts - beforeMounts,
      evidence:
        'jsdom; real ProductProvider/WorkspaceExperienceProvider/page; mocked auth/API/billing/role catalog; not browser timing',
    }),
  );
  expect(requests).toEqual({});
  expect(fetchMock.mock.calls.length - offset).toBe(0);
  expect(document.body).not.toHaveAttribute('data-taskrite-auth-checking');
  expect(mockProductPageMounts).toBe(beforeMounts);
  expect(screen.getByTestId('scope')).toHaveTextContent('"account":10,"product":9');
  view.unmount();
});

test('measures ten sequential focus returns and idle time without accumulating page timers', async () => {
  jest.useFakeTimers();
  render(tree());
  await act(async () => {});
  const offset = fetchMock.mock.calls.length,
    beforeMounts = mockProductPageMounts;
  for (let i = 0; i < 10; i++)
    await act(async () => {
      returnFromTab();
    });
  const afterFocus = fetchMock.mock.calls.length;
  await act(async () => {
    jest.advanceTimersByTime(10 * 60 * 1000);
  });
  console.log(
    'TR_PERF_PRODUCT_FOCUS_X10',
    JSON.stringify({
      requests: counts(offset),
      total: afterFocus - offset,
      idleAdditionalCalls: fetchMock.mock.calls.length - afterFocus,
      newMounts: mockProductPageMounts - beforeMounts,
    }),
  );
  expect(fetchMock.mock.calls.length).toBe(afterFocus);
  expect(mockProductPageMounts).toBe(beforeMounts);
});

test('ten visible window focus/resize returns (DevTools or file picker) do not revalidate or blank the page', async () => {
  render(protectedTree());
  await act(async () => {});
  fireEvent.change(screen.getByRole('textbox', { name: 'Task draft' }), { target: { value: 'Unsaved task' } });
  const offset = fetchMock.mock.calls.length,
    beforeMounts = mockGuardedChildMounts;
  await act(async () => {
    for (let i = 0; i < 10; i++) {
      window.dispatchEvent(new Event('blur'));
      window.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event('focus'));
    }
  });
  expect(fetchMock.mock.calls.length - offset).toBe(0);
  expect(mockGuardedChildMounts).toBe(beforeMounts);
  expect(document.body).not.toHaveAttribute('data-taskrite-auth-checking');
  expect(screen.getByRole('textbox', { name: 'Task draft' })).toHaveValue('Unsaved task');
  console.log(
    'TR_PERF_VISIBLE_FOCUS_X10',
    JSON.stringify({
      events: 10,
      workspaceInvocations: fetchMock.mock.calls.length - offset,
      remounts: mockGuardedChildMounts - beforeMounts,
    }),
  );
});

test('access change revalidates and hides a product after a denied collection response', async () => {
  render(tree());
  await act(async () => {});
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/products')
      ? Promise.resolve({ ok: false, status: 403, json: async () => ({}) })
      : fallback(url, ...args),
  );
  await act(async () => {
    notifyWorkspaceAuthorizationChanged();
  });
  expect(screen.queryByRole('heading', { name: 'Synthetic Product' })).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'This record is not available to your account' })).toBeInTheDocument();
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":null');
});

test('keeps explicit workspace Refresh working', async () => {
  render(tree());
  await act(async () => {});
  const offset = fetchMock.mock.calls.length;
  await act(async () => {
    fireEvent.click(screen.getByText('Refresh workspace manually'));
  });
  expect(counts(offset)['/api/workspace-accounts']).toBe(1);
  expect(counts(offset)['/api/products?page=1&pageSize=100']).toBe(1);
});

test.each([1, 8, 50])('measures bounded directory focus requests with %i manager-owned products', async count => {
  const fallback = fetchMock.getMockImplementation()!;
  const products = Array.from({ length: count }, (_, i) => ({ ...product, id: 9 + i, name: `Synthetic Product ${i}` }));
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/products')
      ? Promise.resolve(ok({ products, total: products.length }))
      : fallback(url, ...args),
  );
  render(tree('/crm/products'));
  await act(async () => {});
  const offset = fetchMock.mock.calls.length,
    beforeMounts = mockProductPageMounts;
  await act(async () => {
    returnFromTab();
  });
  console.log(
    'TR_PERF_PRODUCT_DIRECTORY_FOCUS',
    JSON.stringify({
      products: count,
      requests: counts(offset),
      total: fetchMock.mock.calls.length - offset,
      newMounts: mockProductPageMounts - beforeMounts,
      evidence: 'jsdom; mocked API invocation count, not real HTTP requests',
    }),
  );
  expect(counts(offset)).toEqual({});
  expect(fetchMock.mock.calls.length - offset).toBe(0);
  expect(mockProductPageMounts).toBe(beforeMounts);
});

test.each(['product', 'restricted-product', 'dashboard'])(
  'distinguishes the global %s guard child remount from product-page refetch',
  async guard => {
    function ProtectedPage() {
      React.useEffect(() => {
        mockGuardedChildMounts++;
      }, []);
      return <span>Protected content</span>;
    }
    const content =
      guard === 'dashboard' ? (
        <SupportLandingRoute />
      ) : guard === 'product' ? (
        <ProductGuard>
          <ProtectedPage />
        </ProductGuard>
      ) : (
        <RestrictedSupportRedirect>
          <ProductGuard>
            <ProtectedPage />
          </ProductGuard>
        </RestrictedSupportRedirect>
      );
    const guardedTree = () => (
      <ProductProvider>
        <WorkspaceExperienceProvider>
          <MemoryRouter>{content}</MemoryRouter>
        </WorkspaceExperienceProvider>
      </ProductProvider>
    );
    const view = render(guardedTree());
    await act(async () => {});
    expect(screen.getByText('Protected content')).toBeInTheDocument();
    const offset = fetchMock.mock.calls.length,
      beforeMounts = mockGuardedChildMounts;
    await act(async () => {
      notifyWorkspaceAuthorizationChanged();
    });
    console.log(
      'TR_PERF_GUARDED_FOCUS',
      JSON.stringify({
        guard,
        requests: counts(offset),
        childRemounts: mockGuardedChildMounts - beforeMounts,
        evidence: 'jsdom; actual route/product permission gate and workspace providers; child page is a probe',
      }),
    );
    expect(mockGuardedChildMounts).toBe(beforeMounts);
    expect(screen.getByText('Protected content')).toBeInTheDocument();
    const authOffset = fetchMock.mock.calls.length,
      beforeAuthMounts = mockGuardedChildMounts;
    mockAuthUser = { ...mockAuthUser! };
    view.rerender(guardedTree());
    await act(async () => {});
    console.log(
      'TR_PERF_GUARDED_AUTH_UPDATE',
      JSON.stringify({
        guard,
        requests: counts(authOffset),
        childRemounts: mockGuardedChildMounts - beforeAuthMounts,
        evidence: 'jsdom; same auth identity with new object; not browser or real token transport',
      }),
    );
    expect(mockGuardedChildMounts - beforeAuthMounts).toBe(0);
  },
);

test('initial verification never mounts a protected page before products and permissions settle', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  let finish!: (value: unknown) => void;
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/products')
      ? new Promise(resolve => {
          finish = resolve;
        })
      : fallback(url, ...args),
  );
  render(protectedTree());
  await act(async () => {});
  expect(mockGuardedChildMounts).toBe(0);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  await act(async () => {
    finish(ok({ products: [product], total: 1 }));
  });
  expect(screen.getByRole('textbox', { name: 'Task draft' })).toBeVisible();
  expect(mockGuardedChildMounts).toBe(1);
});

test.each([403, 503, 'network'])(
  'pending authorization stays inaccessible and %s fails closed until explicit successful retry',
  async failure => {
    render(protectedTree());
    await act(async () => {});
    const input = screen.getByRole('textbox', { name: 'Task draft' });
    fireEvent.change(input, { target: { value: 'Private unsaved task' } });
    const fallback = fetchMock.getMockImplementation()!;
    let finish!: (value: unknown) => void, reject!: (error: Error) => void;
    fetchMock.mockImplementation((url: string, ...args: any[]) =>
      new URL(url).pathname.endsWith('/permissions')
        ? new Promise((resolve, fail) => {
            finish = resolve;
            reject = fail;
          })
        : fallback(url, ...args),
    );
    await act(async () => {
      notifyWorkspaceAuthorizationChanged();
    });
    expect(input).toBeInTheDocument();
    expect(input).not.toBeVisible();
    expect(screen.queryByRole('textbox', { name: 'Task draft' })).not.toBeInTheDocument();
    expect(document.body).toHaveAttribute('data-taskrite-auth-checking');
    expect(mockGuardedChildMounts).toBe(1);
    await act(async () => {
      if (failure === 'network') reject(new Error('unavailable'));
      else finish({ ok: false, status: failure });
    });
    expect(input).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox', { hidden: true })).not.toBeInTheDocument();
    expect(screen.getByText('Workspace access could not be verified')).toBeInTheDocument();
    fetchMock.mockImplementation(fallback);
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    });
    expect(screen.getByRole('textbox', { name: 'Task draft' })).toHaveValue('unsaved');
    expect(mockGuardedChildMounts).toBe(2);
  },
);

test('repeated tab returns preserve the open creation dialog and its unsaved fields without a loading shield', async () => {
  render(protectedTree());
  await act(async () => {});
  const input = screen.getByRole('textbox', { name: 'Task draft' });
  fireEvent.change(input, { target: { value: 'Keep task draft' } });
  fireEvent.click(screen.getByRole('button', { name: 'Create task' }));
  const dialog = screen.getByRole('dialog', { name: 'Create task' });
  const title = screen.getByRole('textbox', { name: 'New task title' });
  fireEvent.change(title, { target: { value: 'Unsaved new task' } });
  const offset = fetchMock.mock.calls.length;
  for (let i = 0; i < 10; i++)
    await act(async () => {
      returnFromTab();
    });
  expect(screen.getByRole('textbox', { name: 'Task draft' })).toBe(input);
  expect(input).toHaveValue('Keep task draft');
  expect(mockGuardedChildMounts).toBe(1);
  expect(fetchMock.mock.calls.length).toBe(offset);
  expect(screen.getByRole('dialog', { name: 'Create task' })).toBe(dialog);
  expect(dialog).toBeVisible();
  expect(title).toHaveValue('Unsaved new task');
  expect(document.body).not.toHaveAttribute('data-taskrite-auth-checking');
});

test('ten authorization events during a pending same-scope request share one workspace validation', async () => {
  render(tree());
  await act(async () => {});
  const fallback = fetchMock.getMockImplementation()!;
  let finish!: (value: unknown) => void;
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/products') && !new URL(url).searchParams.has('accountId')
      ? new Promise(resolve => {
          finish = resolve;
        })
      : fallback(url, ...args),
  );
  const offset = fetchMock.mock.calls.length;
  await act(async () => {
    for (let i = 0; i < 10; i++) notifyWorkspaceAuthorizationChanged();
  });
  expect(counts(offset)['/api/products?page=1&pageSize=100']).toBe(1);
  expect(counts(offset)['/api/workspace-accounts']).toBe(1);
  await act(async () => {
    finish(ok({ products: [product], total: 1 }));
  });
  expect(counts(offset)['/api/products/roles']).toBe(1);
  expect(fetchMock.mock.calls.length - offset).toBe(10);
  console.log(
    'TR_PERF_COALESCED_FOCUS',
    JSON.stringify({ events: 10, validations: 1, requests: counts(offset), total: 10 }),
  );
});

test('Product detail keeps an unsaved GitLab draft across focus and fresh metadata checks', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/gitlab/config')
      ? Promise.resolve(
          ok({
            configs: [
              {
                id: 3,
                productId: 9,
                baseUrl: 'https://gitlab.example.test',
                projectId: '10',
                projectName: 'Repo',
                hasToken: true,
                isActive: true,
              },
            ],
          }),
        )
      : fallback(url, ...args),
  );
  render(tree());
  await act(async () => {});
  fireEvent.click(screen.getByRole('tab', { name: /^Integrations/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  fireEvent.click(screen.getByRole('button', { name: 'Manage: Repo' }));
  fireEvent.change(screen.getByPlaceholderText('https://gitlab.company.local'), {
    target: { value: 'https://draft.example.test' },
  });
  const beforeMounts = mockProductPageMounts;
  await act(async () => {
    returnFromTab();
  });
  expect(screen.getByPlaceholderText('https://gitlab.company.local')).toHaveValue('https://draft.example.test');
  expect(mockProductPageMounts).toBe(beforeMounts);
});

test('invited member starts company creation from the page header without gaining product creation in the invited company', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/workspace-accounts')
      ? Promise.resolve(ok({ accounts: [{ id: 10, name: 'Invited Company', role: 'member' }], canCreateCompany: true }))
      : fallback(url, ...args),
  );
  render(tree('/crm/products'));
  await act(async () => {});
  const create = screen.getByRole('button', { name: 'New workspace' });
  expect(create.closest('header')).not.toBeNull();
  expect(screen.queryByRole('button', { name: 'New product' })).not.toBeInTheDocument();
  expect(screen.queryByText(/Company management and product creation scope/)).not.toBeInTheDocument();
  fireEvent.click(create);
  const dialog = screen.getByRole('dialog', { name: 'New workspace' });
  expect(within(dialog).getByRole('textbox', { name: 'Workspace name' })).toBeInTheDocument();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByRole('dialog', { name: 'New workspace' })).not.toBeInTheDocument();
  expect(
    fetchMock.mock.calls.some(
      ([url, options]) => options?.method === 'POST' && !new URL(url).pathname.endsWith('/card-summaries'),
    ),
  ).toBe(false);
});

function integrationApi(initial: Array<Record<string, unknown>>, denied = false) {
  const fallback = fetchMock.getMockImplementation()!;
  let configs = initial;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/gitlab/config') && options?.method === 'PUT') {
      if (denied) return Promise.resolve({ ok: false, status: 403 });
      const body = JSON.parse(String(options.body));
      configs = body.configs.map((item: Record<string, unknown>, index: number) => {
        const { personalAccessToken, ...metadata } = item;
        return { ...metadata, id: item.id ?? 30 + index, productId: 9, hasToken: true };
      });
      return Promise.resolve(ok({ success: true }));
    }
    if (path.includes('/gitlab/config/') && options?.method === 'DELETE') {
      configs = configs.filter(config => config.id !== Number(path.split('/').pop()));
      return Promise.resolve(ok({ success: true }));
    }
    if (path.endsWith('/gitlab/config')) return Promise.resolve(ok({ configs }));
    return fallback(url, options);
  });
}
const savedIntegration = {
  id: 3,
  productId: 9,
  baseUrl: 'https://gitlab.fixture.test',
  projectId: '10',
  projectName: 'Repo',
  hasToken: true,
  isActive: true,
};
async function openIntegrationHub() {
  render(tree());
  await act(async () => {});
  fireEvent.click(screen.getByRole('tab', { name: /^Integrations/ }));
}
test('Integration Hub edits a single existing repository by ID without resending its token', async () => {
  integrationApi([savedIntegration]);
  await openIntegrationHub();
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  fireEvent.click(screen.getByRole('button', { name: 'Manage: Repo' }));
  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Renamed repo' } });
  await act(async () => {
    fireEvent.submit(screen.getByLabelText('Project Name').closest('form')!);
  });
  const writes = fetchMock.mock.calls.filter(
    ([url, options]) => new URL(url).pathname.endsWith('/gitlab/config') && options?.method === 'PUT',
  );
  expect(writes).toHaveLength(1);
  expect(JSON.parse(writes[0][1].body)).toMatchObject({
    productId: 9,
    configs: [{ id: 3, projectName: 'Renamed repo' }],
  });
  expect(writes[0][1].body).not.toContain('personalAccessToken');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
test('Integration Hub creates a connection using the existing list contract and clears the token after save', async () => {
  integrationApi([]);
  await openIntegrationHub();
  fireEvent.click(screen.getByRole('button', { name: 'Connect' }));
  for (const [label, value] of [
    ['GitLab Base URL', 'https://gitlab.fixture.test'],
    ['Project Name', 'New repo'],
    ['Project ID / Path', 'team/new'],
    ['Personal Access Token', 'synthetic-hub-token'],
  ]) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  await act(async () => {
    fireEvent.submit(screen.getByLabelText('Project Name').closest('form')!);
  });
  const writes = fetchMock.mock.calls.filter(
    ([url, options]) => new URL(url).pathname.endsWith('/gitlab/config') && options?.method === 'PUT',
  );
  expect(writes).toHaveLength(1);
  expect(JSON.parse(writes[0][1].body)).toMatchObject({
    configs: [{ projectId: 'team/new', personalAccessToken: 'synthetic-hub-token' }],
  });
  expect(writes[0][0]).not.toContain('synthetic-hub-token');
  expect(screen.queryByLabelText('Personal Access Token')).not.toBeInTheDocument();
});
test('Integration Hub disconnects only the selected repository through DELETE', async () => {
  integrationApi([savedIntegration, { ...savedIntegration, id: 4, projectName: 'Mobile' }]);
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  try {
    await openIntegrationHub();
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Disconnect: Mobile' }));
    });
    const dialog = await screen.findByRole('dialog', { name: 'Remove GitLab connection' });
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(0);
    const approve = within(dialog).getByRole('button', { name: 'Remove connection' });
    fireEvent.click(approve);
    fireEvent.click(approve);
    await waitFor(() =>
      expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(1),
    );
    expect(confirm).not.toHaveBeenCalled();
    const deletes = fetchMock.mock.calls.filter(([, options]) => options?.method === 'DELETE');
    expect(deletes).toHaveLength(1);
    expect(new URL(deletes[0][0]).pathname).toBe('/api/products/9/gitlab/config/4');
    expect(screen.getByText('Repo')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText('Mobile')).not.toBeInTheDocument());
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(false);
  } finally {
    confirm.mockRestore();
  }
});
test('Integration Hub permission denial during save removes credential controls', async () => {
  integrationApi([savedIntegration], true);
  await openIntegrationHub();
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  fireEvent.click(screen.getByRole('button', { name: 'Manage: Repo' }));
  await act(async () => {
    fireEvent.submit(screen.getByLabelText('Project Name').closest('form')!);
  });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Personal Access Token')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'GitLab' })).not.toBeInTheDocument();
  expect(jest.requireMock('@/context/NotificationContext').useNotification().addNotification).toHaveBeenCalledWith(
    "You don't have permission to manage this workspace.",
    'error',
  );
});

test('GitLab disconnect cancel and Escape keep the repository and send no DELETE', async () => {
  integrationApi([savedIntegration]);
  await openIntegrationHub();
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  fireEvent.click(screen.getByRole('button', { name: 'Disconnect: Repo' }));
  fireEvent.click(
    within(await screen.findByRole('dialog', { name: 'Remove GitLab connection' })).getByRole('button', {
      name: 'Cancel',
    }),
  );
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(0);
  expect(screen.getByText('Repo')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Disconnect: Repo' }));
  await screen.findByRole('dialog');
  fireEvent.keyDown(window, { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(0);
  expect(screen.getByText('Repo')).toBeInTheDocument();
});

test('a rejected GitLab disconnect keeps metadata and reports an error without a success notice', async () => {
  integrationApi([savedIntegration]);
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) =>
    options?.method === 'DELETE'
      ? Promise.resolve({ ok: false, status: 500, json: async () => ({}) })
      : fallback(url, options),
  );
  await openIntegrationHub();
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  const notify = jest.requireMock('@/context/NotificationContext').useNotification().addNotification as jest.Mock;
  notify.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Disconnect: Repo' }));
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove connection' }));
  await waitFor(() => expect(notify).toHaveBeenCalledWith(expect.any(String), 'error'));
  expect(notify.mock.calls.filter(([, kind]) => kind === 'success')).toHaveLength(0);
  expect(screen.getByText('Repo')).toBeInTheDocument();
  expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'DELETE')).toHaveLength(1);
});
test('focus does not change a new connection draft into an existing repository edit', async () => {
  integrationApi([savedIntegration]);
  await openIntegrationHub();
  fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add connection' }));
  fireEvent.change(screen.getByLabelText('Project Name'), { target: { value: 'Unsaved new repository' } });
  await act(async () => {
    returnFromTab();
  });
  expect(screen.getByLabelText('Project Name')).toHaveValue('Unsaved new repository');
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Connect' })).toBeInTheDocument();
  expect(screen.getByLabelText('Personal Access Token')).toHaveAttribute('aria-required', 'true');
});

test('company/product switch drops the old draft before new membership validation completes', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, ...args: any[]) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/products'))
      return Promise.resolve(ok({ products: [product, { ...product, id: 19, accountId: 20 }], total: 2 }));
    if (path.endsWith('/workspace-accounts'))
      return Promise.resolve(
        ok({
          accounts: [
            { id: 10, name: 'A', role: 'owner' },
            { id: 20, name: 'B', role: 'owner' },
          ],
        }),
      );
    return fallback(url, ...args);
  });
  render(protectedTree());
  await act(async () => {});
  const input = screen.getByRole('textbox', { name: 'Task draft' });
  fireEvent.change(input, { target: { value: 'Company A private draft' } });
  fireEvent.click(screen.getByRole('button', { name: 'Switch company' }));
  expect(input).not.toBeInTheDocument();
  await act(async () => {});
  expect(screen.getByTestId('scope')).toHaveTextContent('"account":20,"product":19');
  expect(screen.getByRole('textbox', { name: 'Task draft' })).toHaveValue('unsaved');
});

test('logout drops the admitted page and private form immediately', async () => {
  const view = render(protectedTree());
  await act(async () => {});
  const input = screen.getByRole('textbox', { name: 'Task draft' });
  mockAuthUser = null;
  view.rerender(protectedTree());
  await act(async () => {});
  expect(input).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Signed out' })).toBeInTheDocument();
  expect(document.body).not.toHaveAttribute('data-taskrite-auth-checking');
});

function directoryFixture(size = 12) {
  const records = Array.from({ length: size }, (_, i) => ({
    ...product,
    id: 9 + i,
    name: `Accessible Product ${i + 1}`,
  }));
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) =>
    new URL(url).pathname.endsWith('/products')
      ? Promise.resolve(ok({ products: records, total: records.length }))
      : fallback(url, options),
  );
  return records;
}

test('grid shows all accessible memberships despite an old filter URL and navigates without changing sidebar scope', async () => {
  directoryFixture();
  mockBillingOverview = {
    accountId: 10,
    planName: 'Free',
    usage: [{ metricKey: 'MaxProducts', limitValue: 3, usedValue: 1 }],
  };
  render(tree('/crm/products?q=hidden&status=inactive&page=2'));
  await act(async () => {});
  expect(screen.getAllByRole('link', { name: /Accessible Product/ })).toHaveLength(12);
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /next page|previous page/i })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'New product' })).toBeEnabled();
  await act(async () => {
    fireEvent.click(screen.getByRole('link', { name: /Accessible Product 12 / }));
  });
  expect(screen.getByRole('heading', { name: 'Accessible Product 12' })).toBeInTheDocument();
  expect(screen.getByTestId('scope')).toHaveTextContent('"account":10,"product":9');
  expect(screen.getByTestId('scope')).toHaveTextContent('/crm/products/20');
});

test('creation quota disables creation without truncating accessible products', async () => {
  directoryFixture();
  mockBillingOverview = {
    accountId: 10,
    planName: 'Free',
    usage: [{ metricKey: 'MaxProducts', limitValue: 3, usedValue: 3 }],
  };
  render(tree('/crm/products'));
  await act(async () => {});
  expect(screen.getAllByRole('link', { name: /Accessible Product/ })).toHaveLength(12);
  expect(screen.getByRole('button', { name: 'New product' })).toBeDisabled();
});

test('a member cannot create account products or access manager-only detail tabs/actions', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/workspace-accounts'))
      return Promise.resolve(ok({ accounts: [{ id: 10, name: 'Company', role: 'member' }] }));
    if (path.endsWith('/products'))
      return Promise.resolve(ok({ products: [{ ...product, managerUserId: 88 }], total: 1 }));
    return fallback(url, options);
  });
  const view = render(tree('/crm/products'));
  await act(async () => {});
  expect(screen.queryByRole('button', { name: 'New product' })).not.toBeInTheDocument();
  await act(async () => {
    fireEvent.click(screen.getByRole('link', { name: /Synthetic Product/ }));
  });
  expect(screen.getAllByRole('tab')).toHaveLength(2);
  expect(screen.queryByRole('tab', { name: /settings|integrations|audit|invitations/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /edit product|invite member/i })).not.toBeInTheDocument();
  view.unmount();
});

test('an unauthorized deep-link ID has no detail content or entity requests', async () => {
  render(tree('/crm/products/999'));
  await act(async () => {});
  expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Synthetic Product' })).not.toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([url]) => /\/products\/999\//.test(new URL(url).pathname))).toBe(false);
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":9');
});

test('manager retains six tabs, existing invite modal and audit route under the detail product scope', async () => {
  directoryFixture(2);
  render(tree('/crm/products/10'));
  await act(async () => {});
  expect(screen.getAllByRole('tab')).toHaveLength(6);
  fireEvent.click(screen.getByRole('tab', { name: /invitations/i }));
  fireEvent.click(screen.getByRole('button', { name: /add member/i }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByRole('textbox', { name: /email/i }), {
    target: { value: 'new-member@example.test' },
  });
  fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'Software Developer' } });
  await act(async () => {
    fireEvent.click(within(dialog).getByRole('button', { name: /send invitation/i }));
  });
  const invitation = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST');
  expect(invitation).toBeDefined();
  expect(JSON.parse(invitation![1].body)).toMatchObject({
    product_id: 10,
    invited_email: 'new-member@example.test',
    role_name: 'Software Developer',
  });
  await act(async () => {
    fireEvent.click(screen.getByRole('tab', { name: /audit/i }));
  });
  expect(fetchMock.mock.calls.some(([url]) => new URL(url).pathname.includes('/products/10/audit'))).toBe(true);
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":9');
});

test('member role/remove actions keep the detail entity scope and existing confirmation, with Escape restoring focus', async () => {
  directoryFixture(2);
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) =>
    new URL(url).pathname.endsWith('/team') && !options?.method
      ? Promise.resolve(
          ok({
            members: [
              { userId: 77, userName: 'Teammate', email: 'teammate@example.test', roleName: 'Software Developer' },
            ],
          }),
        )
      : fallback(url, options),
  );
  render(tree('/crm/products/10'));
  await act(async () => {});
  fireEvent.click(screen.getByRole('tab', { name: /members/i }));
  expect(screen.queryByText(/Joined:/i)).not.toBeInTheDocument(); // API supplies no join date: never fabricate today.
  const actions = screen.getByRole('button', { name: /: Teammate$/ });
  fireEvent.click(actions);
  fireEvent.keyDown(screen.getByRole('button', { name: /change role/i }), { key: 'Escape' });
  expect(actions).toHaveFocus();
  expect(actions).toHaveAttribute('aria-expanded', 'false');
  fireEvent.click(actions);
  fireEvent.click(screen.getByRole('button', { name: /change role/i }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: 'Product Owner' } });
  await act(async () => {
    fireEvent.click(within(dialog).getByRole('button', { name: /^save$/i }));
  });
  expect(
    fetchMock.mock.calls.some(
      ([, options]) =>
        options?.body &&
        JSON.stringify(JSON.parse(options.body)).includes('"productId":10,"userId":77,"roleName":"Product Owner"'),
    ),
  ).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: /: Teammate$/ }));
  fireEvent.click(screen.getByRole('button', { name: /^remove$/i }));
  expect(within(screen.getByRole('dialog')).getByText('Teammate')).toBeInTheDocument();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
  expect(fetchMock.mock.calls.some(([url]) => new URL(url).pathname.endsWith('/10/team/77'))).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: /: Teammate$/ }));
  fireEvent.click(screen.getByRole('button', { name: /^remove$/i }));
  await act(async () => {
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }));
  });
  expect(
    fetchMock.mock.calls.some(
      ([url, options]) => new URL(url).pathname.endsWith('/10/team/77') && options?.method === 'PUT',
    ),
  ).toBe(true);
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":9');
});

function render(ui: React.ReactElement) {
  const wrap = (value: React.ReactElement) => <AppDialogProvider>{value}</AppDialogProvider>;
  const view = baseRender(wrap(ui));
  return { ...view, rerender: (next: React.ReactElement) => view.rerender(wrap(next)) };
}
