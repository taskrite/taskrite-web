import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProductManagement from '../ProductManagement';
import { authFetch } from '@/lib/api/apiClient';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true, isEnterpriseDeployment: false }));
const mockUser = { userId: 7, role: 'user', username: 'Ada' };
let mockWorkspace: any;
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockWorkspace }));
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
  useWorkspaceExperience: () => ({ canAccessSmtpSettings: false }),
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
const fetchMock = authFetch as jest.Mock;
const first = { id: 101, name: 'First workspace product', accountId: 11, managerUserId: 7, status: true };
const second = { id: 202, name: 'Second workspace product', accountId: 22, managerUserId: 7, status: true };
const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data });
const tree = () => (
  <MemoryRouter initialEntries={['/crm/products']}>
    <ProductManagement />
  </MemoryRouter>
);

beforeEach(() => {
  jest.clearAllMocks();
  sessionStorage.clear();
  mockWorkspace = {
    currentAccountId: 11,
    currentAccountName: 'Company A',
    currentProductId: 101,
    isLoading: false,
    accountsLoading: false,
    accounts: [],
    canCreateCompany: false,
    canCreateAccountProduct: false,
    refreshProducts: jest.fn(),
    refreshAccounts: jest.fn(),
    productCollection: { products: [first, second], total: 2 },
  };
  fetchMock.mockImplementation(async (url: string, options?: any) => {
    const parsed = new URL(url, 'http://localhost');
    if (parsed.pathname.endsWith('/card-summaries')) {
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
    if (parsed.pathname.endsWith('/products')) {
      const account = parsed.searchParams.get('accountId');
      if (!account) throw new Error('The directory must use an explicit workspace');
      return ok({
        products: account === '11' ? [first] : account === '22' ? [second] : [],
        total: account === '33' ? 0 : 1,
      });
    }
    if (parsed.pathname.endsWith('/gitlab/config')) return { ok: true, status: 204 };
    return ok({ invitations: [] });
  });
});

test('requests only selected-workspace products and removes the old company combo', async () => {
  render(tree());
  expect(await screen.findByText(first.name)).toBeInTheDocument();
  expect(screen.queryByText(second.name)).not.toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([url]) => new URL(url).searchParams.get('accountId') === '11')).toBe(true);
  expect(screen.queryByLabelText('Selected company')).not.toBeInTheDocument();
});

test('does not let a delayed response from the previous workspace replace the current directory', async () => {
  let resolveFirst!: (value: unknown) => void;
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, ...args: any[]) =>
    new URL(url).pathname.endsWith('/products') && new URL(url).searchParams.get('accountId') === '11'
      ? new Promise(resolve => {
          resolveFirst = resolve;
        })
      : fallback(url, ...args),
  );
  const view = render(tree());
  await waitFor(() => expect(resolveFirst).toBeDefined());
  mockWorkspace = { ...mockWorkspace, currentAccountId: 22, currentAccountName: 'Company B', currentProductId: 202 };
  view.rerender(tree());
  expect(await screen.findByText(second.name)).toBeInTheDocument();
  await act(async () => resolveFirst(ok({ products: [first], total: 1 })));
  expect(screen.queryByText(first.name)).not.toBeInTheDocument();
  expect(screen.getByText(second.name)).toBeInTheDocument();
});

test('an empty workspace does not reuse products cached for another workspace', async () => {
  mockWorkspace = {
    ...mockWorkspace,
    currentAccountId: 33,
    currentAccountName: 'Empty workspace',
    currentProductId: null,
  };
  render(tree());
  expect(await screen.findByText(/no products in the selected workspace/)).toBeInTheDocument();
  expect(screen.queryByText(first.name)).not.toBeInTheDocument();
  expect(screen.queryByText(second.name)).not.toBeInTheDocument();
});

test('fast A to B to A switching discards the first A summary even after returning to A', async () => {
  let firstResolve!: (value: any) => void;
  let aRequests = 0;
  const fallback = fetchMock.getMockImplementation()!;
  fetchMock.mockImplementation((url: string, options?: any) => {
    if (
      new URL(url).pathname.endsWith('/card-summaries') &&
      JSON.parse(options.body).accountId === 11 &&
      ++aRequests === 1
    )
      return new Promise(resolve => {
        firstResolve = resolve;
      });
    return fallback(url, options);
  });
  const view = render(tree());
  await waitFor(() => expect(firstResolve).toBeDefined());
  mockWorkspace = { ...mockWorkspace, currentAccountId: 22, currentAccountName: 'Company B', currentProductId: 202 };
  view.rerender(tree());
  expect(await screen.findByText(second.name)).toBeInTheDocument();
  mockWorkspace = { ...mockWorkspace, currentAccountId: 11, currentAccountName: 'Company A', currentProductId: 101 };
  view.rerender(tree());
  expect(await screen.findByText(first.name)).toBeInTheDocument();
  await waitFor(() => expect(aRequests).toBe(2));
  await act(async () =>
    firstResolve(
      ok({
        accountId: 11,
        items: [
          {
            productId: 101,
            pendingInvitations: 999,
            invitationsLoaded: true,
            gitlabConnections: 999,
            activeGitlabConnections: 999,
            gitlabLoaded: true,
            gitlabProjectNames: ['STALE SECRET'],
          },
        ],
      }),
    ),
  );
  expect(screen.queryByText(/999|STALE SECRET/)).not.toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([url]) => new URL(url).pathname.endsWith('/gitlab/config'))).toBe(false);
});

test('without a workspace the primary creation action explicitly creates a workspace', async () => {
  mockWorkspace = {
    ...mockWorkspace,
    currentAccountId: null,
    currentAccountName: '',
    currentProductId: null,
    canCreateCompany: true,
  };
  render(tree());
  const create = await screen.findByRole('button', { name: 'New workspace' });
  expect(screen.queryByRole('button', { name: 'New product' })).not.toBeInTheDocument();
  fireEvent.click(create);
  expect(screen.getByRole('dialog', { name: 'New workspace' })).toBeInTheDocument();
  expect(screen.getByRole('textbox', { name: 'Workspace name' })).toBeInTheDocument();
  expect(fetchMock.mock.calls.some(([url]) => new URL(url).pathname.endsWith('/products'))).toBe(false);
});
