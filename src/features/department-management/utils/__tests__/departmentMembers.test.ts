import type { DepartmentMember, ProductUser } from '../../types';
import {
  assignableUsers,
  departmentRoleLabel,
  filterDepartmentMembers,
  isDepartmentManager,
  searchProductUsers,
} from '../departmentMembers';

const member = (userId: number, userName: string, role?: string): DepartmentMember => ({
  id: userId,
  userId,
  departmentId: 1,
  userName,
  email: `${userName.toLowerCase()}@example.test`,
  joinDate: '',
  role,
});
const user = (userId: number, name: string, role = 'Developer'): ProductUser => ({
  id: userId,
  userId,
  name,
  email: '',
  role,
});

test('only the department role "manager" makes a department manager', () => {
  expect(isDepartmentManager({ role: ' Manager ' })).toBe(true);
  expect(isDepartmentManager({ role: 'product manager' })).toBe(false);
  expect(isDepartmentManager({})).toBe(false);
});

test('an empty role reads as member and a legacy role keeps its own name', () => {
  const labels = { roleManager: 'Manager', roleMember: 'Member' };
  expect(departmentRoleLabel('manager', labels)).toBe('Manager');
  expect(departmentRoleLabel(null, labels)).toBe('Member');
  expect(departmentRoleLabel('lead', labels)).toBe('Lead');
});

test('search looks at name, email and role and combines with the role filter', () => {
  const members = [member(1, 'Ada', 'manager'), member(2, 'Bora'), member(3, 'Adam')];
  const names = (search: string, role: string) =>
    filterDepartmentMembers(members, search, role).map(item => item.userName);
  expect(names(' ADA ', 'all')).toEqual(['Ada', 'Adam']);
  expect(names('ada', 'member')).toEqual(['Adam']);
  expect(names('bora@', 'all')).toEqual(['Bora']);
  expect(names('', 'manager')).toEqual(['Ada']);
});

test('offers each person of the product once and leaves out members and rows without a user', () => {
  const users = [user(1, 'Ada'), user(2, 'Bora'), user(2, 'Bora K.'), user(0, 'Invited')];
  expect(assignableUsers(users, [member(1, 'Ada')])).toEqual([user(2, 'Bora K.')]);
});

test('people search follows the letter case rules of the locale', () => {
  const users = [user(1, 'İpek'), user(2, 'Bora', 'Tester')];
  expect(searchProductUsers(users, 'ipek', 'tr')).toEqual([users[0]]);
  expect(searchProductUsers(users, 'tester', 'en')).toEqual([users[1]]);
  expect(searchProductUsers(users, ' ', 'en')).toEqual(users);
});
