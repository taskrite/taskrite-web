import { mapUsers } from '../../api/userManagementApi';
import { EMPTY_FILTERS, filterUsers, type DirectoryFilters } from '../userDirectory';

const users = mapUsers({
  users: [
    { id: 1, username: 'ada', mail: 'ada@example.test', name: 'Ada', surname: 'Lovelace', isActive: true },
    { ID: 2, Username: 'grace', Mail: 'grace@example.test', Name: 'Grace', Surname: 'Hopper', Is_Active: false },
  ],
});
const find = (filters: Partial<DirectoryFilters>, locale: 'en' | 'tr' = 'en') =>
  filterUsers(users, { ...EMPTY_FILTERS, ...filters }, locale).map(user => user.id);

test('both answer shapes and both spellings are read', () => {
  expect(users[1]).toEqual(expect.objectContaining({ id: 2, username: 'grace', isActive: false, phone: null }));
  expect(mapUsers([{ id: 3 }])).toHaveLength(1);
  expect(mapUsers({})).toEqual([]);
  expect(mapUsers(null)).toEqual([]);
});

test('filters match the shown text, ignore case and combine', () => {
  expect(find({})).toEqual([1, 2]);
  expect(find({ name: ' ADA love ' })).toEqual([1]);
  expect(find({ email: 'example', username: 'grace' })).toEqual([2]);
  expect(find({ username: 'ada', name: 'hopper' })).toEqual([]);
  expect(find({ status: 'pasif' }, 'tr')).toEqual([2]);
});
