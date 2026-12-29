import { isSidebarItemActive } from '../navigationPaths';

jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

test.each([
  ['/crm/support-tickets', '/crm/support-tickets/19', true],
  ['/crm/support-tickets', '/crm/support-tickets-other', false],
  ['/crm/products', '/crm/products/4', true],
  ['/crm/products', '/crm/products/4/departments/9', false],
  ['/crm/departments', '/crm/products/4/departments/9', true],
  ['/crm/task-management', '/crm/products/4/tasks/27', true],
  ['/crm/gitlab', '/crm/gitlab/merge-requests/2-7', true],
  ['/', '/crm/calendar', false],
])('%s active on %s = %s', (item, path, expected) => {
  expect(isSidebarItemActive(item, path)).toBe(expected);
});
