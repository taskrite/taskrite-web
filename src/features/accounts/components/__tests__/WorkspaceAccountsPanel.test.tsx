import React from 'react';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { ProductProvider, useProduct } from '@/context/ProductContext';
import WorkspaceAccountsPanel from '../WorkspaceAccountsPanel';
import { authFetch } from '@/lib/api/apiClient';
jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
jest.mock('@/context/AuthContext', () => {
  const user = { userId: 7 };
  return { useAuth: () => ({ user }) };
});
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const mock = authFetch as jest.Mock;
let accounts: any[], products: any[], eligible: boolean;
const ok = (data: unknown) => ({ ok: true, json: async () => data });
function Scope() {
  const p = useProduct();
  return (
    <output data-testid="scope">
      {JSON.stringify({
        account: p.currentAccountId,
        product: p.currentProductId,
        create: p.canCreateAccountProduct,
        billing: p.canManageBilling,
        checking: p.accountsLoading,
      })}
    </output>
  );
}
beforeEach(() => {
  localStorage.clear();
  accounts = [
    { id: 11, name: 'Company A', role: 'owner' },
    { id: 22, name: 'Company B', role: 'member' },
  ];
  products = [
    { id: 101, name: 'Atlas', accountId: 11 },
    { id: 202, name: 'Atlas', accountId: 22 },
  ];
  eligible = false;
  mock.mockReset().mockImplementation(async (url: string, init: any) => {
    if (url.includes('workspace-accounts')) {
      if (init?.method === 'POST') {
        accounts.push({ id: 33, name: JSON.parse(init.body).name, role: 'owner' });
        eligible = false;
        return ok(accounts[accounts.length - 1]);
      }
      return ok({ accounts: [...accounts], canCreateCompany: eligible });
    }
    return ok({ products });
  });
});

it.each(['owner', 'admin', 'billing_admin'])(
  'billing requires verified actual ownership, not the assigned %s role',
  async role => {
    accounts[0].role = role;
    accounts[0].isOwner = false;
    render(
      <ProductProvider>
        <WorkspaceAccountsPanel />
        <Scope />
      </ProductProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"checking":false'));
    expect(screen.getByTestId('scope')).toHaveTextContent('"billing":false');
    accounts[0].isOwner = true;
    fireEvent.click(screen.getByText('Refresh'));
    await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"billing":true'));
    fireEvent.change(screen.getByLabelText('Selected workspace'), { target: { value: '22' } });
    expect(screen.getByTestId('scope')).toHaveTextContent('"billing":false');
  },
);
it('switches account and product identity together, separates account role from product role and refreshes demotions', async () => {
  render(
    <ProductProvider>
      <WorkspaceAccountsPanel />
      <Scope />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"create":true'));
  fireEvent.change(screen.getByLabelText('Selected workspace'), { target: { value: '22' } });
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"account":22'));
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":202');
  expect(screen.getByTestId('scope')).toHaveTextContent('"create":false');
  fireEvent.change(screen.getByLabelText('Selected workspace'), { target: { value: '11' } });
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"create":true'));
  accounts[0].role = 'member';
  fireEvent.click(screen.getByText('Refresh'));
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"create":false'));
});
it('summarizes the selected workspace using its actual role and accessible product count', async () => {
  render(
    <ProductProvider>
      <WorkspaceAccountsPanel />
      <Scope />
    </ProductProvider>,
  );
  expect(await screen.findByText('1 accessible product')).toBeInTheDocument();
  expect(screen.getByText('Owner')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Company A' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Selected workspace'), { target: { value: '22' } });
  await waitFor(() => expect(screen.getByText('Member')).toBeInTheDocument());
  expect(screen.getByRole('heading', { name: 'Company B' })).toBeInTheDocument();
  expect(await screen.findByText('1 accessible product')).toBeInTheDocument();
});
it('invited-only member creates an independent empty company without losing the existing product', async () => {
  accounts = [accounts[1]];
  products = [products[1]];
  eligible = true;
  const r = render(
    <ProductProvider>
      <WorkspaceAccountsPanel />
      <Scope />
    </ProductProvider>,
  );
  fireEvent.click(await screen.findByText('New workspace'));
  expect(screen.getByRole('dialog', { name: 'New workspace' })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Workspace name'), { target: { value: 'My company' } });
  fireEvent.click(screen.getByText('Create workspace'));
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"account":33'));
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":null');
  expect(accounts.find(a => a.id === 22)?.role).toBe('member');
  r.unmount();
  render(
    <ProductProvider>
      <WorkspaceAccountsPanel />
      <Scope />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"account":33'));
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":null');
});
it('does not grant create permission while membership verification is pending or failed', async () => {
  let resolve!: (value: unknown) => void;
  mock.mockImplementation((url: string) =>
    url.includes('workspace-accounts')
      ? new Promise(r => {
          resolve = r;
        })
      : Promise.resolve(ok({ products })),
  );
  render(
    <ProductProvider>
      <WorkspaceAccountsPanel />
      <Scope />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"product":101'));
  expect(resolve).toBeDefined();
  expect(screen.getByTestId('scope')).toHaveTextContent('"create":false');
  await act(async () => {
    resolve({ ok: false, status: 503 });
  });
  expect(screen.getByTestId('scope')).toHaveTextContent('"create":false');
  await screen.findByText(/Workspaces could not/);
});
it('does not activate API account scope from a faster account response before the product snapshot settles', async () => {
  const { setApiAccountScope, getApiAccountScope } = jest.requireActual('@/lib/auth/accountScope');
  setApiAccountScope(null);
  let resolve!: (value: unknown) => void;
  mock.mockImplementation((url: string) =>
    url.includes('workspace-accounts')
      ? Promise.resolve(ok({ accounts, canCreateCompany: false }))
      : new Promise(r => {
          resolve = r;
        }),
  );
  render(
    <ProductProvider>
      <WorkspaceAccountsPanel />
      <Scope />
    </ProductProvider>,
  );
  await screen.findByRole('option', { name: /Company A/ });
  expect(getApiAccountScope()).toBeNull();
  await act(async () => {
    resolve(ok({ products }));
  });
  await waitFor(() => expect(getApiAccountScope()).toBe(11));
});

it('revalidates a restored workspace when the product snapshot activates the API scope but no product remains', async () => {
  localStorage.setItem('taskrite.account.v1.7', '22');
  localStorage.setItem('taskrite.product.v2.7', '202');
  let finishProducts!: (value: unknown) => void;
  let abortPreviousAccountRequest!: (error: Error) => void;
  let accountRequests = 0;
  mock.mockImplementation((url: string) => {
    if (!url.includes('workspace-accounts'))
      return new Promise(resolve => {
        finishProducts = resolve;
      });
    accountRequests++;
    if (accountRequests === 2)
      return new Promise((_, reject) => {
        abortPreviousAccountRequest = reject;
      });
    return Promise.resolve(ok({ accounts }));
  });
  render(
    <ProductProvider>
      <WorkspaceAccountsPanel />
      <Scope />
    </ProductProvider>,
  );
  await waitFor(() => expect(accountRequests).toBe(2));
  expect(screen.getByTestId('scope')).toHaveTextContent('"account":22');
  await act(async () => {
    finishProducts(ok({ products: [products[0]] }));
  });
  await act(async () => {
    abortPreviousAccountRequest(new DOMException('Session changed', 'AbortError'));
  });
  expect(accountRequests).toBe(3);
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":null');
  expect(screen.getByTestId('scope')).toHaveTextContent('"checking":false');
  expect(screen.getByText('0 accessible products')).toBeVisible();
});
