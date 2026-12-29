import type { Product, TeamMember } from '../../types';
import {
  EMPTY_PRODUCT_FORM,
  isProductFormChanged,
  productFormPayload,
  productManagerOptions,
  productToForm,
} from '../productForm';

const product: Product = {
  id: 9,
  name: 'Atlas',
  manager: 'Ada',
  managerUserId: 4,
  status: 'active',
  teamSize: 1,
  createdAt: '',
  description: 'Maps',
  productImageUrl: null,
};
const member = (userId: number, productId = 9): TeamMember => ({
  id: userId,
  userId,
  productId,
  name: `User ${userId}`,
  email: '',
  role: 'Developer',
  joinDate: '',
});

test('a form is changed when a stored field differs; the manager name alone does not count', () => {
  const form = productToForm(product);
  expect(isProductFormChanged(form, product)).toBe(false);
  expect(isProductFormChanged({ ...form, manager: 'Renamed' }, product)).toBe(false);
  expect(isProductFormChanged({ ...form, manager_user_id: 5 }, product)).toBe(true);
  expect(isProductFormChanged(EMPTY_PRODUCT_FORM, null)).toBe(true);
});

test('the request stores the status as a number and an empty image as null', () => {
  expect(productFormPayload(productToForm({ ...product, status: 'inactive' }))).toEqual({
    name: 'Atlas',
    description: 'Maps',
    status: 0,
    productImageUrl: null,
  });
});

test('the current manager can be chosen even when missing from the team', () => {
  const options = { product, creator: null, managerRoleLabel: 'Manager' };
  const ids = (teamMembers: TeamMember[]) =>
    productManagerOptions({ ...options, teamMembers }).map(item => item.userId);
  expect(ids([member(5), member(6, 10)])).toEqual([4, 5]);
  expect(ids([member(5), member(4)])).toEqual([5, 4]);
});

test('a new product can only be managed by its creator', () => {
  const options = { product: null, teamMembers: [member(5)], managerRoleLabel: 'Manager' };
  expect(productManagerOptions({ ...options, creator: null })).toEqual([]);
  expect(productManagerOptions({ ...options, creator: { userId: 3, username: 'bora' } })).toEqual([
    expect.objectContaining({ userId: 3, name: 'bora', email: '' }),
  ]);
});
