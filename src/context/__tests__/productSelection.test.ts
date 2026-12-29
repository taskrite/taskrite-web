import type { ProductWorkspace } from '@/features/accounts/utils/productAccount';
import { pickProduct, restoreProductSelection, selectionStorageKeys } from '../productSelection';

const product = (id: number, name: string, accountId: number) => ({ id, name, accountId }) as ProductWorkspace;
const products = [product(1, 'Mobile', 10), product(2, 'Web', 20), product(3, 'Web', 20)];
const pick = (overrides: Partial<Parameters<typeof pickProduct>[0]>) =>
  pickProduct({
    products,
    openProductId: null,
    savedChoice: null,
    legacyName: null,
    savedAccountId: null,
    ...overrides,
  });

describe('pickProduct', () => {
  it('opens the first product when nothing is known about the person', () => {
    expect(pick({})).toBe(1);
    expect(pick({ products: [] })).toBeNull();
  });

  it('follows the saved choice, and asks again when that product is gone', () => {
    expect(pick({ savedChoice: '2', openProductId: 1 })).toBe(2);
    expect(pick({ savedChoice: '9', openProductId: 1 })).toBeNull();
    expect(pick({ savedChoice: 'choose', openProductId: 1 })).toBeNull();
  });

  it('keeps the open product before looking at older hints', () => {
    expect(pick({ openProductId: 3, legacyName: 'Mobile', savedAccountId: 10 })).toBe(3);
  });

  it('uses a legacy product name only when it is unambiguous', () => {
    expect(pick({ legacyName: 'Mobile', savedAccountId: 20 })).toBe(1);
    expect(pick({ legacyName: 'Web' })).toBeNull();
    expect(pick({ legacyName: 'Gone', savedAccountId: 20 })).toBe(2);
  });

  it('asks for a product when the remembered account has none', () => {
    expect(pick({ savedAccountId: 99 })).toBeNull();
  });
});

describe('restoreProductSelection', () => {
  const keys = selectionStorageKeys(7);
  const restore = (rememberAccount = true) =>
    restoreProductSelection({ keys, products, openProductId: null, rememberAccount });

  beforeEach(() => localStorage.clear());

  it('stores the opened product with its account and forgets the legacy name', () => {
    localStorage.setItem('selectedProduct', 'Mobile');

    expect(restore()).toBe(1);
    expect(localStorage.getItem('taskrite.product.v2.7')).toBe('1');
    expect(localStorage.getItem('taskrite.account.v1.7')).toBe('10');
    expect(localStorage.getItem('selectedProduct')).toBeNull();
  });

  it('remembers that the person still has to choose', () => {
    localStorage.setItem('selectedProduct', 'Web');

    expect(restore()).toBeNull();
    expect(localStorage.getItem('taskrite.product.v2.7')).toBe('choose');
  });

  it('ignores the remembered account when accounts are not used', () => {
    localStorage.setItem('taskrite.account.v1.7', '20');

    expect(restore(false)).toBe(1);
    expect(localStorage.getItem('taskrite.account.v1.7')).toBe('20');
  });
});
