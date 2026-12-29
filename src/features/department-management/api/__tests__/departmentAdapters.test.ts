import {
  parseDepartment,
  parseDepartmentCategories,
  parseDepartmentMembers,
  parseDepartments,
  parseProductUser,
} from '../departmentAdapters';

test('reads both spellings of a department and drops departments of another product', () => {
  const rows = [
    { id: 1, productId: 9, name: 'Desk', memberCount: 2 },
    { Id: 2, ProductId: 9, Name: 'Lab', UserCount: 3 },
    { id: 3, productId: 10, name: 'Other product' },
  ];
  const parsed = parseDepartments({ departments: rows }, 9);
  expect(parsed.map(item => [item.id, item.name, item.userCount])).toEqual([
    [1, 'Desk', 2],
    [2, 'Lab', 3],
  ]);
  expect(parseDepartments(rows, 9)).toEqual(parsed);
  expect(parseDepartments(null, 9)).toEqual([]);
});

test('a member preview of another department is left out', () => {
  const { memberPreview } = parseDepartment(
    {
      id: 1,
      memberPreview: [
        { departmentId: 1, userId: 4, userName: 'Ada' },
        { departmentId: 2, userId: 5, userName: 'Bora' },
      ],
    },
    9,
  );
  expect(memberPreview?.map(item => item.userId)).toEqual([4]);
});

test('categories need an id and a name; negative ids are built-in ones', () => {
  const rows = [
    { id: -1, name: 'Software' },
    { id: 0, name: 'No id' },
    { id: 3, name: '' },
  ];
  expect(parseDepartmentCategories({ categories: rows }).map(item => item.id)).toEqual([-1]);
});

test('members default to the requested department and the member role', () => {
  expect(parseDepartmentMembers([{ User_ID: 4, Name: 'Ada' }], 7)).toEqual([
    expect.objectContaining({ userId: 4, userName: 'Ada', departmentId: 7, role: 'member' }),
  ]);
});

test('reads a person of the product', () => {
  expect(parseProductUser({ userId: '4', username: 'ada', roleName: 'Tester' })).toMatchObject({
    userId: 4,
    name: 'ada',
    role: 'Tester',
  });
});
