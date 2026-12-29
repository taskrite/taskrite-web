import { parseProductMembers } from '../members';

const ada = { userId: 1, name: 'Ada', avatarUrl: null, profileImageUrl: null, roleName: '' };

it.each([
  ['a list', [{ userId: 1, name: 'Ada' }]],
  ['camelCase', { members: [{ id: '1', userName: ' Ada ' }] }],
  ['PascalCase', { Members: [{ UserId: 1, Name: 'Ada' }] }],
])('reads members sent as %s', (_shape, payload) => {
  expect(parseProductMembers(payload)).toEqual([ada]);
});

it('leaves out entries without an id and names people without a name', () => {
  expect(parseProductMembers([{ name: 'Nobody' }, { userId: -1 }, { userId: 3, name: ' ' }])).toEqual([
    { ...ada, userId: 3, name: 'User #3' },
  ]);
  expect(parseProductMembers(null)).toEqual([]);
});
