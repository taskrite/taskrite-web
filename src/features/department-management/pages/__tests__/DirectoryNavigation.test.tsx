import { AppDialogProvider } from '@/context/AppDialogContext';
import React from 'react';
import { render as baseRender, screen, waitFor, fireEvent, act, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { ProductDirectoryRoute, DepartmentDirectoryRoute } from '@/app/routes/directoryRoutes';
import { authFetch } from '@/lib/api/apiClient';
import { NEW_CATEGORY_VALUE } from '../../utils/departmentCategoryChoices';
jest.mock('@/context/ChatHubContext', () => ({ useChatHub: () => ({ connection: null, isConnected: false }) }));

let mockAuthUser = { userId: 7, role: 'admin', username: 'Ada', email: 'ada@example.test' };
let mockProductPageMounts = 0;

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/app/routes/routeConfig', () => {
  const React = jest.requireActual('react');
  const ActualProductPage = jest.requireActual('@/features/product-management/pages/ProductManagement').default;
  return {
    ProductManagement: () => {
      React.useEffect(() => {
        mockProductPageMounts++;
      }, []);
      return <ActualProductPage />;
    },
    ProductDepartmentManagement: jest.requireActual('../ProductDepartmentManagement').default,
  };
});
jest.mock('@/context/AuthContext', () => {
  return { useAuth: () => ({ user: mockAuthUser }) };
});
jest.mock('@/context/ProductContext', () => {
  const value = {
    currentProduct: 'Workspace A',
    currentProductId: 1,
    currentAccountId: 10,
    isLoading: false,
    currentProductRecord: { id: 1, name: 'Workspace A', managerUserId: 7 },
    products: [{ id: 1, name: 'Workspace A' }],
    refreshProducts: jest.fn(),
    setCurrentProduct: jest.fn(),
  };
  return { useProduct: () => value };
});
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => {
  const t = jest.requireActual('@/i18n').getT('en');
  return { useI18n: () => ({ locale: 'en', t }) };
});
jest.mock('@/context/NotificationContext', () => {
  const addNotification = jest.fn();
  return { useNotification: () => ({ addNotification }) };
});
jest.mock('@/context/WorkspaceExperienceContext', () => ({
  useWorkspaceExperience: () => ({ canAccessSmtpSettings: true }),
}));
jest.mock('@/hooks/useProductRoles', () => {
  const value = { roles: [], options: [] };
  return { useProductRoles: () => value };
});
jest.mock('@/features/billing/hooks/useBillingOverview', () => {
  const value = { overview: null, refresh: jest.fn() };
  return { useBillingOverview: () => value, findBillingUsage: () => null, isUsageAtLimit: () => false };
});
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

const product = {
  id: 9,
  name: 'Navigation Product',
  managerUserId: 7,
  managerUserName: 'Ada',
  teamCount: 3,
  status: true,
  description: 'Product overview content',
};
const department = {
  id: 12,
  productId: 1,
  name: 'Navigation Department',
  categoryName: 'IT',
  userCount: 3,
  description: 'Department overview content',
};
const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data });
const fetchMock = authFetch as jest.Mock;

beforeEach(() => {
  mockAuthUser = { userId: 7, role: 'admin', username: 'Ada', email: 'ada@example.test' };
  mockProductPageMounts = 0;
  sessionStorage.clear();
  fetchMock.mockReset().mockImplementation(async (url: string) => {
    const path = new URL(url, 'http://localhost').pathname;
    if (/\/products$/.test(path)) return ok({ products: [product], total: 1 });
    if (/\/departments$/.test(path)) return ok({ departments: [department], total: 20 });
    if (/\/departments\/12$/.test(path)) return ok(department);
    if (/\/departments\/\d+$/.test(path)) return { ok: false, status: 404 };
    if (/\/team$/.test(path)) return ok({ members: [{ userId: 7, userName: 'Ada', roleName: 'Product Manager' }] });
    if (/\/users$/.test(path)) return ok({ users: [] });
    if (/\/gitlab\/config$/.test(path)) return { ok: true, status: 204, json: async () => null };
    if (/\/department-categories$/.test(path)) return ok({ categories: [] });
    return ok({ invitations: [] });
  });
});

test.each([false, true])(
  'preserves product detail on a same-identity auth update (GitLab configured: %s)',
  async configured => {
    if (configured) {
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
                    projectName: 'Synthetic repo',
                    hasToken: true,
                    isActive: true,
                  },
                ],
              }),
            )
          : fallback(url, ...args),
      );
    }
    let mounts = 0;
    const tree = () => (
      <MemoryRouter initialEntries={['/crm/products/9']}>
        <BrowserControls />
        <Routes>
          <Route
            path="/crm/products/:productId"
            element={
              <React.Profiler
                id="product"
                onRender={(_id, phase) => {
                  if (phase === 'mount') mounts++;
                }}
              >
                <ProductDirectoryRoute />
              </React.Profiler>
            }
          />
        </Routes>
      </MemoryRouter>
    );
    const view = render(tree());
    await screen.findByRole('heading', { name: 'Navigation Product' });
    await act(async () => {});
    if (configured) {
      fireEvent.click(screen.getByRole('tab', { name: /^Integrations/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
      fireEvent.click(screen.getByRole('button', { name: 'Manage: Synthetic repo' }));
      fireEvent.change(screen.getByPlaceholderText('https://gitlab.company.local'), {
        target: { value: 'https://unsaved.example.test' },
      });
    }
    // The integration tab mounts a lazy mail capability reader. Settle its initial
    // request before measuring requests caused by the identity-preserving update.
    await act(async () => {});
    const before = fetchMock.mock.calls.length;
    mockAuthUser = { ...mockAuthUser };
    view.rerender(tree());
    await act(async () => {});
    const repeated = fetchMock.mock.calls.slice(before).map(([url]) => new URL(url).pathname);
    console.log(
      'TR_PERF_PRODUCT_AUTH_REFRESH',
      JSON.stringify({
        repeatedPaths: repeated,
        mounts: mockProductPageMounts,
        route: screen.getByTestId('location').textContent,
        evidence: 'jsdom; actual product page; mocked auth/API; no browser navigation measurement',
      }),
    );
    expect(repeated).toEqual([]);
    expect(mounts).toBe(1);
    expect(mockProductPageMounts).toBe(1);
    expect(screen.getByTestId('location')).toHaveTextContent('/crm/products/9');
    if (configured)
      expect(screen.getByPlaceholderText('https://gitlab.company.local')).toHaveValue('https://unsaved.example.test');
    const beforeIdentityChange = fetchMock.mock.calls.length;
    mockAuthUser = { ...mockAuthUser, userId: 8 };
    view.rerender(tree());
    await act(async () => {});
    expect(mockProductPageMounts).toBe(2);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(beforeIdentityChange);
    expect(screen.queryByRole('tab', { name: /^Integrations/ })).not.toBeInTheDocument();
  },
);

function BrowserControls() {
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <>
      <output data-testid="location">
        {location.pathname}
        {location.search}
      </output>
      <button onClick={() => navigate(-1)}>Browser Back</button>
      <button onClick={() => navigate(1)}>Browser Forward</button>
    </>
  );
}
test.each([503, 403])(
  'department directory distinguishes HTTP %s from an empty directory and Retry recovers',
  async status => {
    const success = fetchMock.getMockImplementation()!;
    let failed = true;
    fetchMock.mockImplementation((url: string, ...rest: any[]) =>
      new URL(url, 'http://localhost').pathname.endsWith('/departments') && failed
        ? Promise.resolve({ ok: false, status })
        : success(url, ...rest),
    );
    mount('/crm/departments');
    expect(await screen.findByText('Departments could not be loaded')).toBeInTheDocument();
    expect(screen.queryByText('Navigation Department')).not.toBeInTheDocument();
    if (status === 403) expect(screen.getByRole('alert')).toHaveTextContent('You no longer have permission');
    failed = false;
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Navigation Department');
  },
);
test('department save sends one pending request and preserves fields after failure', async () => {
  const success = fetchMock.getMockImplementation()!;
  let finish!: (response: any) => void;
  fetchMock.mockImplementation((url: string, options: any) => {
    const path = new URL(url, 'http://localhost').pathname;
    if (path.endsWith('/department-categories'))
      return Promise.resolve(ok({ categories: [{ id: 1, code: 'IT', name: 'IT', isSystem: true }] }));
    if (path.endsWith('/departments') && options?.method === 'POST')
      return new Promise(resolve => {
        finish = resolve;
      });
    return success(url, options);
  });
  mount('/crm/departments');
  await screen.findByText('Navigation Department');
  fireEvent.click(screen.getByRole('button', { name: /new department/i }));
  const dialog = screen.getByRole('dialog');
  const input = dialog.querySelector('input[type="text"]')!;
  fireEvent.change(input, { target: { value: 'Preserved department' } });
  const save = Array.from(dialog.querySelectorAll('button')).find(button =>
    /create department/i.test(button.textContent || ''),
  )!;
  fireEvent.click(save);
  fireEvent.click(save);
  expect(
    fetchMock.mock.calls.filter(([url, options]) => String(url).endsWith('/departments') && options?.method === 'POST'),
  ).toHaveLength(1);
  await act(async () => {
    finish({ ok: false, status: 500 });
  });
  expect(input).toHaveValue('Preserved department');
  expect(dialog).toBeInTheDocument();
});

test('a department can be saved with a category that the manager names', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const path = new URL(url, 'http://localhost').pathname;
    if (path.endsWith('/department-categories') && options?.method === 'POST')
      return Promise.resolve(ok({ category: { id: 77, code: 'FIELD', name: 'Field work' } }));
    if (path.endsWith('/departments') && options?.method === 'POST') return Promise.resolve(ok({ id: 30 }));
    return fallback(url, options);
  });
  mount('/crm/departments');
  await screen.findByText('Navigation Department');
  fireEvent.click(screen.getByRole('button', { name: /new department/i }));
  const dialog = screen.getByRole('dialog');
  const save = within(dialog).getByRole('button', { name: /create department/i });
  fireEvent.change(dialog.querySelector('input[type="text"]')!, { target: { value: 'Field team' } });
  fireEvent.change(within(dialog).getByRole('combobox'), { target: { value: NEW_CATEGORY_VALUE } });
  expect(save).toBeDisabled();
  fireEvent.change(within(dialog).getByRole('textbox', { name: /new category/i }), { target: { value: 'Field work' } });
  expect(save).toBeEnabled();
  fireEvent.click(save);
  const posted = (suffix: string) =>
    fetchMock.mock.calls.find(([url, options]) => String(url).endsWith(suffix) && options?.method === 'POST');
  await waitFor(() => expect(posted('/departments')).toBeTruthy());
  expect(JSON.parse(posted('/department-categories')![1].body)).toMatchObject({ name: 'Field work' });
  expect(JSON.parse(posted('/departments')![1].body)).toMatchObject({ name: 'Field team', categoryId: 77 });
});

test("only the product's manager may change departments, whatever role the person has", async () => {
  mockAuthUser = { userId: 8, role: 'admin', username: 'Ben', email: 'ben@example.test' };
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) =>
    new URL(url).pathname.endsWith('/team')
      ? Promise.resolve(ok({ members: [{ userId: 8, userName: 'Ben', roleName: 'Product Owner' }] }))
      : fallback(url, options),
  );
  mount('/crm/departments');
  await screen.findByText('Navigation Department');
  await act(async () => {});
  expect(screen.queryByRole('button', { name: /new department/i })).not.toBeInTheDocument();
});

test('the search in the member picker narrows the people it offers', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  const members = ['Eligible Member', 'Other Person'].map((userName, index) => ({
    userId: 8 + index,
    userName,
    email: `person${index}@example.test`,
    roleName: 'Member',
  }));
  fetchMock.mockImplementation((url: string, options?: RequestInit) =>
    new URL(url).pathname.endsWith('/team') ? Promise.resolve(ok({ members })) : fallback(url, options),
  );
  mount('/crm/products/1/departments/12');
  fireEvent.click(await screen.findByRole('button', { name: /^Team Members 0$/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Team Member' }));
  const dialog = screen.getByRole('dialog');
  expect(within(dialog).getAllByRole('checkbox')).toHaveLength(2);
  const search = within(dialog).getByRole('textbox');
  await userEvent.type(search, 'other');
  expect(search).toHaveValue('other');
  expect(within(dialog).getAllByRole('checkbox')).toHaveLength(1);
  expect(within(dialog).getByRole('checkbox', { name: 'Other Person' })).toBeInTheDocument();
});

function mount(path: string) {
  return render(navigationTree(path));
}

function navigationTree(path: string) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <BrowserControls />
      <Routes>
        <Route path="/crm/products" element={<ProductDirectoryRoute />} />
        <Route path="/crm/products/:productId" element={<ProductDirectoryRoute />} />
        <Route path="/crm/departments" element={<DepartmentDirectoryRoute />} />
        <Route
          path="/crm/products/:workspaceProductId/departments/:departmentId"
          element={<DepartmentDirectoryRoute />}
        />
      </Routes>
    </MemoryRouter>
  );
}

test('product directory → full-page detail → browser Back/Forward and explicit return preserve query state', async () => {
  mount('/crm/products?q=Navigation&status=active&page=2');
  const row = await screen.findByRole('link', { name: /Navigation Product/ });
  expect(row).toHaveAttribute('href', '/crm/products/9?q=Navigation&status=active&page=2');
  expect(screen.queryByRole('tab', { name: /^Overview$/i })).not.toBeInTheDocument();
  userEvent.click(row);
  expect(await screen.findByRole('tab', { name: /^Overview$/i })).toBeVisible();
  expect(screen.queryByPlaceholderText(/search products/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Navigation Product/ })).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('button', { name: 'Browser Back' }));
  expect(await screen.findByRole('link', { name: /Navigation Product/ })).toBeVisible();
  expect(screen.getByTestId('location')).toHaveTextContent('/crm/products?q=Navigation&status=active&page=2');
  userEvent.click(screen.getByRole('button', { name: 'Browser Forward' }));
  expect(await screen.findByRole('link', { name: 'Back to Products' })).toBeVisible();
  userEvent.click(screen.getByRole('link', { name: 'Back to Products' }));
  expect(await screen.findByRole('link', { name: /Navigation Product/ })).toBeVisible();
  expect(screen.getByTestId('location')).toHaveTextContent('page=2');
});

test('direct product details resolve independently of directory filtering and refresh', async () => {
  const view = mount('/crm/products/9?q=Different&page=2');
  expect(await screen.findByRole('heading', { name: 'Navigation Product' })).toBeVisible();
  expect(fetchMock).toHaveBeenCalledWith(expect.stringMatching(/\/products\?page=1&pageSize=100$/));
  view.unmount();
  mount('/crm/products/9');
  expect(await screen.findByRole('heading', { name: 'Navigation Product' })).toBeVisible();
});

test.each(['abc', '0', '999'])('invalid/missing product %s never displays another entity', async id => {
  mount(`/crm/products/${id}`);
  expect(await screen.findByRole('heading', { name: 'Record not found' })).toBeVisible();
  expect(screen.queryByText('Product overview content')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Back to Products' })).toHaveAttribute('href', '/crm/products');
});

test('department directory links carry workspace identity and preserve filters on return', async () => {
  mount('/crm/departments?q=Navigation&status=active&page=2');
  const row = await screen.findByRole('link', { name: /Navigation Department/ });
  expect(row).toHaveAttribute('href', '/crm/products/1/departments/12?q=Navigation&status=active&page=2');
  userEvent.click(row);
  expect(await screen.findByRole('button', { name: /^Overview$/i })).toBeVisible();
  expect(screen.queryByPlaceholderText(/search departments/i)).not.toBeInTheDocument();
  userEvent.click(screen.getByRole('link', { name: 'Back to Departments' }));
  expect(await screen.findByRole('link', { name: /Navigation Department/ })).toBeVisible();
  expect(screen.getByTestId('location')).toHaveTextContent('/crm/departments?q=Navigation&status=active&page=2');
});

test('department cards show the full server collection without legacy filtering or per-card member calls', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/departments')
      ? Promise.resolve(
          ok({
            departments: Array.from({ length: 12 }, (_, i) => ({
              ...department,
              id: i + 20,
              name: `Department fixture ${i + 1}`,
              memberPreview: [{ departmentId: i + 20, userId: 91, userName: 'Real Department Member' }],
            })),
            total: 12,
          }),
        )
      : fallback(url, ...args),
  );
  mount('/crm/departments?q=DoesNotMatch&status=inactive&page=99');
  expect(await screen.findAllByRole('link', { name: /Department fixture/ })).toHaveLength(12);
  expect(screen.queryByPlaceholderText(/search departments/i)).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /next page/i })).not.toBeInTheDocument();
  const calls = fetchMock.mock.calls.map(([url]) => String(url));
  expect(calls.filter(url => /\/departments\/\d+\/users/.test(url))).toHaveLength(0);
  expect(calls.filter(url => /\/departments\?/.test(url))).toHaveLength(0);
});

test('a forbidden department list reveals neither card names nor member identities', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/departments')
      ? Promise.resolve({ ok: false, status: 403 })
      : fallback(url, ...args),
  );
  mount('/crm/departments');
  await act(async () => {});
  expect(screen.queryByRole('link', { name: /Navigation Department/ })).not.toBeInTheDocument();
  expect(document.querySelector('[data-department-avatar]')).toBeNull();
});

test.each([0, 3])(
  'department avatar remainder uses live memberCount %s rather than the legacy count',
  async memberCount => {
    const fallback = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((url: string, ...args: any[]) =>
      new URL(url).pathname.endsWith('/departments')
        ? Promise.resolve(
            ok({
              departments: [
                {
                  ...department,
                  userCount: 12,
                  memberCount,
                  memberPreview: Array.from({ length: memberCount }, (_, i) => ({
                    departmentId: 12,
                    userId: 80 + i,
                    userName: `Live Member ${i}`,
                  })),
                },
              ],
            }),
          )
        : fallback(url, ...args),
    );
    mount('/crm/departments');
    await screen.findByRole('link', { name: /Navigation Department/ });
    expect(document.querySelectorAll('[data-department-avatar]')).toHaveLength(memberCount);
    expect(screen.queryByText('12 team members')).not.toBeInTheDocument();
  },
);

test('existing manual refresh and export remain in a compact disclosure without a directory toolbar', async () => {
  mount('/crm/departments');
  await screen.findByRole('link', { name: /Navigation Department/ });
  const menu = screen.getByLabelText('More department actions');
  fireEvent.click(menu);
  const details = menu.closest('details')!;
  details.open = true;
  expect(within(details).getByRole('button', { name: 'Export' })).toBeInTheDocument();
  fireEvent.click(within(details).getByRole('button', { name: 'Refresh' }));
  await waitFor(() =>
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/departments'))).toHaveLength(2),
  );
  expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
});

test('ordinary users retain detail access without management actions', async () => {
  mockAuthUser = { ...mockAuthUser, role: 'user', userId: 55 };
  mount('/crm/products/1/departments/12');
  expect(await screen.findByRole('heading', { name: 'Navigation Department' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /edit department/i })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: /settings/i }));
  expect(screen.queryByRole('button', { name: /delete/i })).toBeNull();
});

test('department edit and confirmed delete retain existing scoped endpoints and payloads', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const path = new URL(url).pathname;
    if (options?.method === 'PUT' || options?.method === 'DELETE') return Promise.resolve(ok({}));
    if (path.endsWith('/department-categories'))
      return Promise.resolve(ok({ categories: [{ id: 1, name: 'IT', code: 'IT' }] }));
    if (path.endsWith('/departments/12')) return Promise.resolve(ok({ ...department, categoryId: 1 }));
    return fallback(url, options);
  });
  mount('/crm/products/1/departments/12');
  fireEvent.click(await screen.findByRole('button', { name: /edit department/i }));
  const dialog = screen.getByRole('dialog');
  fireEvent.change(within(dialog).getByPlaceholderText('Enter name'), { target: { value: 'Updated Department' } });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Update' }));
  await waitFor(() => expect(fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT')).toBeTruthy());
  const put = fetchMock.mock.calls.find(([, options]) => options?.method === 'PUT')!;
  expect(String(put[0])).toMatch(/\/products\/1\/departments\/12$/);
  expect(JSON.parse(put[1].body)).toMatchObject({ name: 'Updated Department', categoryId: 1 });
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Department tabs' })).getByRole('button', { name: 'Settings' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Navigation Department');
  expect(
    fetchMock.mock.calls.find(
      ([url, options]) => String(url).endsWith('/departments/12') && options?.method === 'DELETE',
    ),
  ).toBeFalsy();
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/crm/departments'));
  expect(
    fetchMock.mock.calls.find(
      ([url, options]) => String(url).endsWith('/departments/12') && options?.method === 'DELETE',
    ),
  ).toBeTruthy();
});

test('department member removal retains confirmation, scope and member refresh', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  let removed = false;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    if (options?.method === 'DELETE') {
      removed = true;
      return Promise.resolve(ok({}));
    }
    if (new URL(url).pathname.endsWith('/departments/12/users'))
      return Promise.resolve(
        ok({
          users: removed
            ? []
            : [
                {
                  id: 101,
                  userId: 8,
                  departmentId: 12,
                  userName: 'Department Member',
                  email: 'member@example.test',
                  role: 'Member',
                },
              ],
        }),
      );
    return fallback(url, options);
  });
  const confirm = jest.spyOn(window, 'confirm').mockReturnValue(true);
  mount('/crm/products/1/departments/12');
  fireEvent.click(await screen.findByRole('button', { name: /^Team Members 1$/i }));
  expect(await screen.findByText('member@example.test')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /member actions/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
  const dialog = await screen.findByRole('dialog');
  expect(removed).toBe(false);
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm' }));
  await waitFor(() => expect(screen.queryByText('member@example.test')).not.toBeInTheDocument());
  expect(
    fetchMock.mock.calls.find(
      ([url, options]) => String(url).endsWith('/departments/12/users/8') && options?.method === 'DELETE',
    ),
  ).toBeTruthy();
  expect(confirm).not.toHaveBeenCalled();
  confirm.mockRestore();
});

test('member picker adds only a selected product member to the current department', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const path = new URL(url).pathname;
    if (options?.method === 'POST') return Promise.resolve(ok({}));
    if (path.endsWith('/team'))
      return Promise.resolve(
        ok({
          members: [{ userId: 8, userName: 'Eligible Member', email: 'eligible@example.test', roleName: 'Member' }],
        }),
      );
    return fallback(url, options);
  });
  mount('/crm/products/1/departments/12');
  fireEvent.click(await screen.findByRole('button', { name: /^Team Members 0$/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Team Member' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Eligible Member' }));
  fireEvent.click(within(dialog).getByRole('button', { name: 'Add Team Member' }));
  await waitFor(() => expect(fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')).toBeTruthy());
  const post = fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')!;
  expect(String(post[0])).toMatch(/\/products\/1\/departments\/12\/users$/);
  expect(JSON.parse(post[1].body)).toEqual({ userId: 8, role: 'member' });
});

test('department retry submits only the selected members that were not already added', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  const added: number[] = [];
  const submissions: number[] = [];
  let failSecond = true;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const path = new URL(url).pathname;
    if (path.endsWith('/team'))
      return Promise.resolve(
        ok({
          members: [8, 9].map(userId => ({
            userId,
            userName: `Eligible ${userId}`,
            roleName: 'Member',
          })),
        }),
      );
    if (path.endsWith('/departments/12/users')) {
      if (options?.method === 'POST') {
        const { userId } = JSON.parse(String(options.body));
        submissions.push(userId);
        if (userId === 9 && failSecond) return Promise.resolve({ ok: false, status: 503 });
        added.push(userId);
        return Promise.resolve(ok({}));
      }
      return Promise.resolve(
        ok({ users: added.map(userId => ({ id: userId, userId, userName: `Eligible ${userId}` })) }),
      );
    }
    return fallback(url, options);
  });
  mount('/crm/products/1/departments/12');
  fireEvent.click(await screen.findByRole('button', { name: /^Team Members 0$/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Add Team Member' }));
  const dialog = screen.getByRole('dialog');
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Eligible 8' }));
  fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Eligible 9' }));
  const save = within(dialog).getByRole('button', { name: 'Add Team Member' });
  fireEvent.click(save);
  fireEvent.click(save);
  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Retry the remaining selection');
  await waitFor(() => expect(within(dialog).queryByRole('checkbox', { name: 'Eligible 8' })).toBeNull());
  expect(within(dialog).getByRole('checkbox', { name: 'Eligible 9' })).toBeChecked();
  failSecond = false;
  fireEvent.click(save);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(submissions).toEqual([8, 9, 9]);
});

test('permission editor keeps a failed draft and omits unchanged GitLab settings on retry', async () => {
  const fallback = fetchMock.getMockImplementation()!;
  const writes: Array<{ path: string; draft: unknown }> = [];
  let complete!: (response: unknown) => void;
  fetchMock.mockImplementation((url: string, options?: RequestInit) => {
    const path = new URL(url).pathname.toLowerCase();
    if (path.endsWith('/team'))
      return Promise.resolve(ok({ members: [{ userId: 8, userName: 'Scoped member', roleName: 'Member' }] }));
    if (path.endsWith('/users/8/gitlab-permissions'))
      return Promise.resolve(ok({ permissions: [], effectivePermissions: [] }));
    if (path.endsWith('/users/8/permissions')) {
      if (options?.method !== 'PUT') return Promise.resolve(ok({ canDeleteTasks: false }));
      writes.push({ path, draft: JSON.parse(String(options.body)) });
      return new Promise(resolve => {
        complete = resolve;
      });
    }
    return fallback(url, options);
  });
  mount('/crm/products/9');
  fireEvent.click(await screen.findByRole('tab', { name: /^Team Members/i }));
  fireEvent.click(await screen.findByRole('button', { name: /Member actions.*Scoped member/ }));
  fireEvent.click(screen.getByRole('button', { name: 'View permissions' }));
  const dialog = screen.getByRole('dialog', { name: 'View permissions' });
  const permission = await within(dialog).findByRole('checkbox', { name: /Task delete permission/ });
  expect(dialog).toHaveTextContent('Navigation Product');
  expect(dialog).toHaveTextContent('Scoped member');
  fireEvent.click(permission);
  const save = within(dialog).getByRole('button', { name: 'Save' });
  fireEvent.click(save);
  fireEvent.click(save);
  expect(writes).toHaveLength(1);
  await act(async () => {
    complete({ ok: false, status: 503, json: async () => ({ code: 'unavailable' }) });
  });
  expect(await within(dialog).findByRole('alert')).toBeVisible();
  expect(permission).toBeChecked();
  fireEvent.click(save);
  await act(async () => {
    complete(ok({}));
  });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(writes).toHaveLength(2);
  expect(writes[1]).toEqual({
    path: '/api/productusermanagement/9/users/8/permissions',
    draft: {
      canDeleteTasks: true,
      canManageSprints: false,
      canEditOtherTasks: false,
      canAccessDeliveryControl: false,
      canAssignSupportTickets: false,
    },
  });
  expect(
    fetchMock.mock.calls.some(([url, options]) => /gitlab-permissions$/.test(String(url)) && options?.method === 'PUT'),
  ).toBe(false);
});

test('direct department details reject a different workspace and a mismatching response', async () => {
  const view = mount('/crm/products/99/departments/12');
  expect(await screen.findByRole('heading', { name: 'This record is not available to your account' })).toBeVisible();
  expect(fetchMock).not.toHaveBeenCalled();
  view.unmount();
  fetchMock.mockResolvedValue(ok({ ...department, productId: 99 }));
  mount('/crm/products/1/departments/12');
  expect(await screen.findByRole('heading', { name: 'Record not found' })).toBeVisible();
  expect(screen.queryByText('Department overview content')).not.toBeInTheDocument();
});

test('detail permission and server failures are explicit and retry can recover', async () => {
  fetchMock.mockResolvedValue({ ok: false, status: 403 });
  const view = mount('/crm/products/9');
  expect(await screen.findByRole('heading', { name: 'This record is not available to your account' })).toBeVisible();
  view.unmount();
  fetchMock.mockResolvedValue({ ok: false, status: 500 });
  mount('/crm/products/9');
  expect(await screen.findByRole('button', { name: 'Try again' })).toBeVisible();
  fetchMock.mockResolvedValue(ok({ products: [product], total: 1 }));
  userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('heading', { name: 'Navigation Product' })).toBeVisible();
});

test('legacy product query parameters do not create filter UI or truncate the grid', async () => {
  mount('/crm/products?page=2&status=active');
  await screen.findByRole('link', { name: /Navigation Product/ });
  expect(screen.queryByRole('textbox', { name: /search products/i })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /next page|previous page/i })).not.toBeInTheDocument();
  expect(fetchMock.mock.calls.filter(([url]) => new URL(url).pathname === '/api/products')).toEqual([
    [expect.stringMatching(/page=1&pageSize=100$/)],
  ]);
});

describe('Phase 5 product directory request boundaries', () => {
  test.each([503, 401, 403, 429, 'timeout'])(
    'does not retry %s on rerender or notification; one Retry makes one request',
    async status => {
      const notify = jest.requireMock('@/context/NotificationContext').useNotification().addNotification as jest.Mock;
      notify.mockClear();
      const defaultFetch = fetchMock.getMockImplementation()!;
      fetchMock.mockImplementation(async (url: string) => {
        if (new URL(url).pathname === '/api/products') {
          if (status === 'timeout') throw new Error('timeout');
          return { ok: false, status, json: async () => ({}) };
        }
        return defaultFetch(url);
      });
      const r = mount('/crm/products');
      await screen.findByRole('button', { name: 'Retry' });
      const count = () => fetchMock.mock.calls.filter(([url]) => new URL(url).pathname === '/api/products').length;
      expect(count()).toBe(1);
      expect(notify).toHaveBeenCalledTimes(1);
      notify('Unrelated notification', 'info');
      r.rerender(navigationTree('/crm/products'));
      expect(count()).toBe(1);
      fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
      await waitFor(() => expect(count()).toBe(2));
      expect(notify.mock.calls.filter(([message]) => message !== 'Unrelated notification')).toHaveLength(2);
      fetchMock.mockImplementation(defaultFetch);
      fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
      await screen.findByRole('link', { name: /Navigation Product/ });
      expect(count()).toBe(3);
      r.unmount();
    },
  );
  test('an in-flight failure after unmount adds no toast and makes no retry', async () => {
    const notify = jest.requireMock('@/context/NotificationContext').useNotification().addNotification as jest.Mock;
    notify.mockClear();
    let resolve!: (value: unknown) => void;
    const defaultFetch = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((url: string) =>
      new URL(url).pathname === '/api/products'
        ? new Promise(r => {
            resolve = r;
          })
        : defaultFetch(url),
    );
    const r = mount('/crm/products');
    await waitFor(() => expect(resolve).toBeDefined());
    r.unmount();
    await act(async () => {
      resolve({ ok: false, status: 503 });
    });
    expect(notify).not.toHaveBeenCalled();
  });
});

function render(ui: React.ReactElement) {
  const wrap = (value: React.ReactElement) => <AppDialogProvider>{value}</AppDialogProvider>;
  const view = baseRender(wrap(ui));
  return { ...view, rerender: (next: React.ReactElement) => view.rerender(wrap(next)) };
}
test('product manager makes a member department manager and the list shows the new role', async () => {
  const success = fetchMock.getMockImplementation()!;
  let role = 'Member';
  fetchMock.mockImplementation((url: string, options: any) => {
    const path = new URL(url, 'http://localhost').pathname;
    if (path.endsWith('/departments/12/users/5/role') && options?.method === 'PUT') {
      role = JSON.parse(options.body).role;
      return Promise.resolve(ok({ success: true }));
    }
    if (path.endsWith('/departments/12/users'))
      return Promise.resolve(
        ok({ users: [{ id: 1, userId: 5, userName: 'Selin Arslan', email: 'selin@example.test', role }] }),
      );
    return success(url, options);
  });
  mount('/crm/products/1/departments/12');
  fireEvent.click(await screen.findByRole('button', { name: /^Team Members 1$/ }));
  expect(await screen.findByText('Selin Arslan')).toBeInTheDocument();
  expect(screen.getAllByText('Member').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: /member actions/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Make department manager' }));
  await waitFor(() => expect(role).toBe('manager'));
  expect(await screen.findByText('Department manager', { selector: 'span' })).toHaveAttribute(
    'title',
    expect.stringMatching(/weekly team statistics/),
  );
  fireEvent.click(screen.getByRole('button', { name: /member actions/i }));
  expect(screen.getByRole('button', { name: 'Remove manager role' })).toBeInTheDocument();
});
