import type React from 'react';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { registerProductKeys } from '@/lib/format/productKeys';
import { readLinkedScope } from '../routeScope';
import { useRouteScope } from '../useRouteScope';

const products = [
  { id: 1, name: 'Mobile', accountId: 10 },
  { id: 2, name: 'Web', accountId: 20 },
];
let mockProduct: { currentProductId: number | null; currentAccountId: number | null; products: typeof products };
jest.mock('@/context/ProductContext', () => ({ useProduct: () => mockProduct }));
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

const selectProduct = (index: 0 | 1) => {
  mockProduct = { currentProductId: products[index].id, currentAccountId: products[index].accountId, products };
};

function openAt(address: string) {
  return renderHook(() => ({ scope: useRouteScope(), navigate: useNavigate() }), {
    wrapper: ({ children }: React.PropsWithChildren) => (
      <MemoryRouter initialEntries={[address]}>{children}</MemoryRouter>
    ),
  });
}

beforeEach(() => {
  selectProduct(0);
  registerProductKeys(products, 1);
});

describe('readLinkedScope', () => {
  it('reads the product from the path, the task key or the query', () => {
    expect(readLinkedScope('/crm/products/2/tasks/5', '', 1)).toMatchObject({
      isScoped: true,
      productId: '2',
      selectsProduct: true,
      landing: '/crm/task-management',
    });
    expect(readLinkedScope('/crm/task/WEB-5', '', 1).productId).toBe('2');
    expect(readLinkedScope('/crm/task/5', '', 1).productId).toBe('1');
    expect(readLinkedScope('/crm/support-tickets/5', '?workspace=2', 1)).toMatchObject({
      productId: '2',
      selectsProduct: true,
    });
    expect(readLinkedScope('/crm/todos', '?productId=2&accountId=20', 1)).toMatchObject({
      productId: '2',
      accountId: '20',
      selectsProduct: false,
      landing: '/crm/todos',
    });
  });

  it('does not bind plain pages to a product', () => {
    expect(readLinkedScope('/crm/todos', '?filter=open', 1)).toMatchObject({ isScoped: false, productId: null });
  });
});

describe('useRouteScope', () => {
  it('lets a fresh deep link select an authorized product, but not an unknown one', () => {
    expect(openAt('/crm/products/2/tasks/5?accountId=20').result.current.scope.isWrongScope).toBe(false);
    expect(openAt('/crm/products/3/tasks/5').result.current.scope).toMatchObject({
      isWrongScope: true,
      landing: '/crm/task-management',
    });
  });

  it('rejects a query link that names another product or account', () => {
    expect(openAt('/crm/todos?productId=2').result.current.scope.isWrongScope).toBe(true);
    expect(openAt('/crm/todos?accountId=20').result.current.scope.isWrongScope).toBe(true);
    expect(openAt('/crm/todos?productId=1&accountId=10').result.current.scope.isWrongScope).toBe(false);
  });

  it('leaves a record that was opened in another workspace when going back to it', () => {
    const view = openAt('/crm/support-tickets/5');
    act(() => {
      void view.result.current.navigate('/crm/todos');
    });
    selectProduct(1);
    view.rerender();
    expect(view.result.current.scope.isWrongScope).toBe(false);
    act(() => {
      void view.result.current.navigate(-1);
    });
    expect(view.result.current.scope).toMatchObject({ isWrongScope: true, landing: '/crm/support-tickets' });
  });

  it('does not judge an address before a product is selected', () => {
    mockProduct = { currentProductId: null, currentAccountId: null, products };
    expect(openAt('/crm/products/3/tasks/5').result.current.scope).toMatchObject({
      isWrongScope: false,
      scopeKey: 'no-account:no-product',
    });
  });
});
