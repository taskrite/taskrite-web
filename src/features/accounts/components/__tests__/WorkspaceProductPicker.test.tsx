import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProductProvider, useProduct } from '@/context/ProductContext';
import { authFetch } from '@/lib/api/apiClient';
import WorkspaceProductPicker from '../WorkspaceProductPicker';

jest.mock('@/config/deployment', () => ({ isSaaSDeployment: true }));
jest.mock('@/context/AuthContext', () => ({ useAuth: () => ({ user: { userId: 7 } }) }));
jest.mock('@/context/ThemeContext', () => ({ useTheme: () => ({ theme: 'light' }) }));
jest.mock('@/context/LanguageContext', () => ({ useI18n: () => ({ locale: 'en' }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const create = jest.fn();
const accounts = [
  { id: 11, name: 'Company A', role: 'owner' },
  { id: 22, name: 'Company B', role: 'member' },
  { id: 33, name: 'Empty workspace', role: 'owner' },
];
const products = [
  { id: 101, name: 'Atlas', accountId: 11 },
  { id: 102, name: 'A only', accountId: 11 },
  { id: 202, name: 'Atlas', accountId: 22 },
  { id: 203, name: 'B only', accountId: 22 },
];
const ok = (data: unknown) => ({ ok: true, json: async () => data });

function Harness() {
  const value = useProduct();
  return (
    <>
      <WorkspaceProductPicker onSelect={value.setCurrentProduct} onCreateWorkspace={create} />
      <output data-testid="scope">
        {JSON.stringify({ account: value.currentAccountId, product: value.currentProductId })}
      </output>
      <button onClick={() => void value.refreshProducts()}>Revalidate products</button>
    </>
  );
}

beforeEach(() => {
  localStorage.clear();
  jest.clearAllMocks();
  fetchMock.mockImplementation(async (url: string) =>
    ok(url.includes('workspace-accounts') ? { accounts, canCreateCompany: true } : { products }),
  );
});

test('selects workspace before showing products and keeps same-name products separate', async () => {
  localStorage.setItem('taskrite.product.v2.7', 'choose');
  render(
    <ProductProvider>
      <Harness />
    </ProductProvider>,
  );
  fireEvent.click(await screen.findByRole('option', { name: /Company A/ }));
  expect(await screen.findByRole('option', { name: /A only/ })).toBeInTheDocument();
  expect(screen.getAllByRole('option', { name: /^Atlas,/ })).toHaveLength(1);
  expect(screen.queryByRole('option', { name: /B only/ })).not.toBeInTheDocument();
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":null');
  fireEvent.click(screen.getByRole('button', { name: 'Revalidate products' }));
  await screen.findByRole('option', { name: /A only/ });
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":null');
  fireEvent.click(screen.getByRole('button', { name: /Change workspace/ }));
  fireEvent.click(await screen.findByRole('option', { name: /Company B/ }));
  expect(await screen.findByRole('option', { name: /B only/ })).toBeInTheDocument();
  expect(screen.queryByRole('option', { name: /A only/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: /^Atlas,/ }));
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"product":202'));
  expect(screen.getByTestId('scope')).toHaveTextContent('"account":22');
});

test('distinguishes same-name products within one workspace using account and stable product ID', async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.includes('workspace-accounts')
      ? ok({ accounts: [accounts[0]], canCreateCompany: true })
      : ok({
          products: [
            { id: 101, name: 'Atlas', accountId: 11, accountName: 'Company A' },
            { id: 103, name: 'Atlas', accountId: 11, accountName: 'Company A' },
          ],
        }),
  );
  render(
    <ProductProvider>
      <Harness />
    </ProductProvider>,
  );
  fireEvent.click(await screen.findByRole('option', { name: /Company A/ }));
  expect(await screen.findByRole('option', { name: 'Atlas, Company A, #101' })).toBeInTheDocument();
  expect(screen.getByRole('option', { name: 'Atlas, Company A, #103' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('option', { name: 'Atlas, Company A, #103' }));
  await waitFor(() => expect(screen.getByTestId('scope')).toHaveTextContent('"product":103'));
});

test('empty workspaces remain selectable without falling back to another workspace product', async () => {
  render(
    <ProductProvider>
      <Harness />
    </ProductProvider>,
  );
  fireEvent.click(await screen.findByRole('option', { name: /Empty workspace/ }));
  expect(await screen.findByText(/no products in this workspace/)).toBeInTheDocument();
  expect(screen.getByTestId('scope')).toHaveTextContent('"account":33');
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":null');
  expect(screen.queryByRole('option', { name: /^Atlas,/ })).not.toBeInTheDocument();
});

test('workspace search and creation are distinct from product selection', async () => {
  render(
    <ProductProvider>
      <Harness />
    </ProductProvider>,
  );
  await screen.findByRole('option', { name: /Company A/ });
  expect(screen.queryByRole('option', { name: /^Atlas,/ })).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Search workspaces' }), { target: { value: 'Company B' } });
  expect(screen.queryByRole('option', { name: /Company A/ })).not.toBeInTheDocument();
  expect(screen.getByRole('option', { name: /Company B/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /New workspace/ }));
  expect(create).toHaveBeenCalledTimes(1);
});

test('does not show stale choices when workspace membership verification fails', async () => {
  fetchMock.mockImplementation(async (url: string) =>
    url.includes('workspace-accounts') ? { ok: false, status: 403 } : ok({ products }),
  );
  render(
    <ProductProvider>
      <Harness />
    </ProductProvider>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the list');
  expect(screen.queryByRole('option', { name: /Company A|Company B/ })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /New workspace/ })).not.toBeInTheDocument();
});

test('search focuses each step and keyboard selection exposes the active and selected IDs', async () => {
  render(
    <ProductProvider>
      <Harness />
    </ProductProvider>,
  );
  const activeWorkspace = await screen.findByRole('option', { name: /Company A/, selected: true });
  const workspaceSearch = screen.getByRole('combobox', { name: 'Search workspaces' });
  expect(workspaceSearch).toHaveFocus();
  expect(workspaceSearch).toHaveAttribute('aria-activedescendant', activeWorkspace.id);
  fireEvent.keyDown(workspaceSearch, { key: 'ArrowDown' });
  expect(workspaceSearch).toHaveAttribute(
    'aria-activedescendant',
    screen.getByRole('option', { name: /Company B/ }).id,
  );
  fireEvent.keyDown(workspaceSearch, { key: 'Enter' });
  const productSearch = screen.getByRole('combobox', { name: 'Search products' });
  await screen.findByRole('option', { name: /^Atlas,/ });
  expect(productSearch).toHaveFocus();
  fireEvent.change(productSearch, { target: { value: 'Missing' } });
  expect(screen.getByText('0 results')).toHaveAttribute('role', 'status');
  expect(screen.getByText('No matches.')).toBeInTheDocument();
  fireEvent.change(productSearch, { target: { value: 'Atlas' } });
  fireEvent.keyDown(productSearch, { key: 'Enter' });
  expect(await screen.findByRole('option', { name: /^Atlas,/, selected: true })).toBeInTheDocument();
  expect(screen.getByTestId('scope')).toHaveTextContent('"product":202');
});

test('bounds visible options but can still search all authorized workspaces', async () => {
  const many = Array.from({ length: 100 }, (_, i) => ({ id: i + 100, name: `Workspace ${i + 1}`, role: 'member' }));
  fetchMock.mockImplementation(async (url: string) =>
    ok(url.includes('workspace-accounts') ? { accounts: many } : { products: [] }),
  );
  render(
    <ProductProvider>
      <Harness />
    </ProductProvider>,
  );
  await screen.findByRole('option', { name: /^Workspace 30,/ });
  expect(screen.getAllByRole('option')).toHaveLength(30);
  fireEvent.click(screen.getByRole('button', { name: 'Next results' }));
  expect(screen.getByRole('option', { name: /^Workspace 31,/ })).toHaveAttribute('aria-posinset', '31');
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Workspace 100' } });
  expect(screen.getAllByRole('option')).toHaveLength(1);
  expect(screen.getByRole('option', { name: /^Workspace 100,/ })).toBeInTheDocument();
});
