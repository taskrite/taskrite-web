import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ProductProvider, useProduct } from '../ProductContext';
import { NotificationProvider, useNotification } from '../NotificationContext';
import { authFetch } from '@/lib/api/apiClient';
let mockUser: { userId: number } | null = { userId: 7 };
jest.mock('../AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const products = [
  { id: 101, name: 'Atlas', accountId: 11 },
  { id: 202, name: 'Atlas', accountId: 22 },
];
const ok = (items = products) => ({ ok: true, json: async () => ({ products: items }) });
function Probe() {
  const p = useProduct();
  return (
    <>
      <output data-testid="state">
        {JSON.stringify({
          id: p.currentProductId,
          account: p.currentAccountId,
          error: p.loadError,
          empty: !p.hasProducts,
          choose: p.selectionRequired,
          loading: p.isLoading,
        })}
      </output>
      <button onClick={() => p.setCurrentProduct(101)}>A</button>
      <button onClick={() => p.setCurrentProduct(202)}>B</button>
      <button onClick={() => p.setCurrentProduct(202, 11)}>Mismatch</button>
      <button onClick={() => p.setCurrentProduct(999)}>foreign</button>
      <button onClick={() => void p.refreshProducts()}>retry</button>
    </>
  );
}
beforeEach(() => {
  mockUser = { userId: 7 };
  localStorage.clear();
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(ok());
});
it('selects by ID across duplicate names, persists on reload and rejects inaccessible IDs', async () => {
  const r = render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":101'));
  fireEvent.click(screen.getByText('Mismatch'));
  expect(screen.getByTestId('state')).toHaveTextContent('"id":101');
  fireEvent.click(screen.getByText('B'));
  expect(screen.getByTestId('state')).toHaveTextContent('"account":22');
  fireEvent.click(screen.getByText('foreign'));
  expect(screen.getByTestId('state')).toHaveTextContent('"id":202');
  r.unmount();
  render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":202'));
});
it('does not guess an ambiguous legacy name, even after refresh', async () => {
  localStorage.setItem('selectedProduct', 'Atlas');
  render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"choose":true'));
  fireEvent.click(screen.getByText('retry'));
  await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
  expect(screen.getByTestId('state')).toHaveTextContent('"id":null');
});
it('migrates a unique legacy name and invalidates a revoked product', async () => {
  localStorage.setItem('selectedProduct', 'Solo');
  fetchMock
    .mockResolvedValueOnce(ok([{ id: 202, name: 'Solo', accountId: 22 }]))
    .mockResolvedValueOnce(ok([products[0]]));
  render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":202'));
  fireEvent.click(screen.getByText('retry'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":null'));
  expect(screen.getByTestId('state')).toHaveTextContent('"choose":true');
});
it.each([401, 403, 429, 503])(
  'keeps HTTP %s separate from an empty success without automatic retries',
  async status => {
    fetchMock.mockResolvedValue({ ok: false, status });
    render(
      <ProductProvider>
        <Probe />
      </ProductProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('state')).not.toHaveTextContent('"error":null'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockResolvedValue(ok([]));
    fireEvent.click(screen.getByText('retry'));
    await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"error":null'));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  },
);
it('preserves verified selection on network failure, handles multi-tab selection and ignores a late request', async () => {
  render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":101'));
  act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'taskrite.product.v2.7', newValue: '202' })));
  expect(screen.getByTestId('state')).toHaveTextContent('"id":202');
  fetchMock.mockRejectedValueOnce(new Error('timeout'));
  fireEvent.click(screen.getByText('retry'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"error":"network"'));
  expect(screen.getByTestId('state')).toHaveTextContent('"id":202');
  let resolve!: (value: unknown) => void;
  fetchMock
    .mockImplementationOnce(
      () =>
        new Promise(r => {
          resolve = r;
        }),
    )
    .mockResolvedValueOnce(ok([products[0]]));
  fireEvent.click(screen.getByText('retry'));
  fireEvent.click(screen.getByText('retry'));
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":101'));
  await act(async () => {
    resolve(ok([products[1]]));
  });
  expect(screen.getByTestId('state')).toHaveTextContent('"id":101');
});
it('keeps notification callbacks stable and bounds request/toast counts during notification updates', async () => {
  let requests = 0;
  function FetchProbe() {
    const { addNotification, notifications } = useNotification();
    React.useEffect(() => {
      requests++;
      addNotification('503', 'error');
    }, [addNotification]);
    return (
      <>
        <output data-testid="toasts">{notifications.length}</output>
        <button onClick={() => addNotification('503', 'error')}>same</button>
        <button onClick={() => addNotification('other')}>other</button>
      </>
    );
  }
  const r = render(
    <NotificationProvider>
      <FetchProbe />
    </NotificationProvider>,
  );
  expect(requests).toBe(1);
  expect(screen.getByTestId('toasts')).toHaveTextContent('1');
  fireEvent.click(screen.getByText('same'));
  expect(screen.getByTestId('toasts')).toHaveTextContent('1');
  fireEvent.click(screen.getByText('other'));
  r.rerender(
    <NotificationProvider>
      <FetchProbe />
    </NotificationProvider>,
  );
  expect(requests).toBe(1);
  expect(screen.getByTestId('toasts')).toHaveTextContent('2');
});
it('keeps a newly restored user loading until that user has a verified result', async () => {
  mockUser = null;
  const r = render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  let resolve!: (value: unknown) => void;
  fetchMock.mockImplementationOnce(
    () =>
      new Promise(done => {
        resolve = done;
      }),
  );
  mockUser = { userId: 7 };
  r.rerender(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  expect(screen.getByTestId('state')).toHaveTextContent('"loading":true');
  await act(async () => {
    resolve({ ok: false, status: 503 });
  });
  expect(screen.getByTestId('state')).toHaveTextContent('"loading":false');
  expect(screen.getByTestId('state')).toHaveTextContent('"error":"server"');
});
it('clears cached task data when selecting a different product in the same company', async () => {
  const { queryClient } = jest.requireActual('@/lib/query/queryClient');
  fetchMock.mockResolvedValue(
    ok([
      { id: 101, name: 'Atlas', accountId: 11 },
      { id: 202, name: 'Atlas 2', accountId: 11 },
    ]),
  );
  render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":101'));
  queryClient.setQueryData(['task-management', 'private-old-product'], { title: 'Old task' });
  fireEvent.click(screen.getByText('B'));
  expect(queryClient.getQueryData(['task-management', 'private-old-product'])).toBeUndefined();
  expect(screen.getByTestId('state')).toHaveTextContent('"id":202');
});

it('ignores a product validation started in the first A after A → B → A', async () => {
  render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":101'));
  let finish!: (value: unknown) => void;
  fetchMock.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  fireEvent.click(screen.getByText('retry'));
  fireEvent.click(screen.getByText('B'));
  expect(screen.getByTestId('state')).toHaveTextContent('"id":202');
  fireEvent.click(screen.getByText('A'));
  await act(async () => {
    finish(ok([products[1]]));
  });
  expect(screen.getByTestId('state')).toHaveTextContent('"id":101');
});

it('clears selection on logout and ignores the previous user’s delayed response', async () => {
  const view = render(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":101'));
  let finish!: (value: unknown) => void;
  fetchMock.mockImplementationOnce(
    () =>
      new Promise(resolve => {
        finish = resolve;
      }),
  );
  fireEvent.click(screen.getByText('retry'));
  mockUser = null;
  view.rerender(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  expect(screen.getByTestId('state')).toHaveTextContent('"id":null');
  mockUser = { userId: 8 };
  fetchMock.mockResolvedValueOnce(ok([products[1]]));
  view.rerender(
    <ProductProvider>
      <Probe />
    </ProductProvider>,
  );
  await waitFor(() => expect(screen.getByTestId('state')).toHaveTextContent('"id":202'));
  await act(async () => {
    finish(ok([products[0]]));
  });
  expect(screen.getByTestId('state')).toHaveTextContent('"id":202');
});
