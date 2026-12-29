import type { Department, DepartmentCategory } from '../../types';
import {
  canStoreCategories,
  categoryOptionLabel,
  defaultCategoryValue,
  departmentCategoryValue,
  findCategoryChoice,
  missingStandardCategories,
  NEW_CATEGORY_VALUE,
} from '../departmentCategoryChoices';

const category = (id: number, code: string, name: string): DepartmentCategory => ({ id, code, name });
const department = (fields: Partial<Department>): Department => ({
  id: 1,
  productId: 9,
  name: 'Desk',
  description: '',
  createdAt: '',
  ...fields,
});
const stored = [category(7, 'SUPPORT', 'Support'), category(8, 'LAB', 'Lab')];
const builtIn = [category(-1, 'software', 'Software')];

test('a fresh product offers all standard categories and starts with General', () => {
  expect(missingStandardCategories([])).toHaveLength(9);
  expect(defaultCategoryValue([])).toBe('fixed:GENERAL');
});

test('a stored standard category is not offered a second time', () => {
  expect(missingStandardCategories(stored).map(item => item.code)).not.toContain('SUPPORT');
  expect(defaultCategoryValue(stored)).toBe('7');
});

test('without the category table only the built-in categories of the API are offered', () => {
  expect(canStoreCategories(builtIn)).toBe(false);
  expect(missingStandardCategories(builtIn)).toEqual([]);
  expect(defaultCategoryValue(builtIn)).toBe('-1');
});

test('finds the select value of a department by id, code or name', () => {
  expect(departmentCategoryValue(department({ categoryId: 8 }), stored)).toBe('8');
  expect(departmentCategoryValue(department({ categoryCode: 'support' }), stored)).toBe('7');
  expect(departmentCategoryValue(department({ categoryName: 'finance' }), stored)).toBe('fixed:FINANCE');
  expect(departmentCategoryValue(department({ categoryName: 'Unknown' }), stored)).toBe('');
});

test('a select value leads back to its category; "new" and nothing have none', () => {
  expect(findCategoryChoice('8', stored)).toBe(stored[1]);
  expect(findCategoryChoice('fixed:HR', stored)).toMatchObject({ code: 'HR', name: 'HR' });
  expect(findCategoryChoice(NEW_CATEGORY_VALUE, stored)).toBeNull();
  expect(findCategoryChoice('', stored)).toBeNull();
});

test('known codes are translated and custom categories keep their stored name', () => {
  expect(categoryOptionLabel(category(1, 'SUPPORT', 'Support'), 'tr')).toBe('Destek');
  expect(categoryOptionLabel(category(2, 'LAB', 'Research lab'), 'tr')).toBe('Research lab');
});
