import { departmentIdFromValue, departmentNameById } from '../departments';

const departments = [
  { id: 1, name: 'Finance' },
  { id: 2, name: 'IT' },
];

test('resolves ids, numeric strings and names, in that order', () => {
  expect(departmentIdFromValue(departments, 7)).toBe(7);
  expect(departmentIdFromValue(departments, '2')).toBe(2);
  expect(departmentIdFromValue(departments, ' finance ')).toBe(1);
  expect(departmentIdFromValue(departments, 'Unknown', 'it')).toBe(2);
  expect(departmentIdFromValue(departments, null, 'Unknown')).toBeNull();
  expect(departmentIdFromValue(departments, undefined)).toBeNull();
});

test('falls back when a department is missing', () => {
  expect(departmentNameById(departments, 2)).toBe('IT');
  expect(departmentNameById(departments, 9, 'Other')).toBe('Other');
  expect(departmentNameById(departments, null)).toBe('');
});
