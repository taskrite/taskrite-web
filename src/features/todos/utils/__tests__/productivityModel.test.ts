import {
  calendarDate,
  compareTodos,
  countPanelFilters,
  createTodoMatcher,
  deadlineDays,
  DEFAULT_FILTERS,
  dueDateInputValue,
  isViewCustomized,
  matchesFocus,
  type TodoFilters,
} from '../productivityModel';
import type { Todo } from '../../types';

const now = new Date(2026, 10, 9, 1, 30); // November 9 on the device, whatever its time zone
const task = (overrides: Partial<Todo> = {}): Todo => ({
  id: 1,
  title: 'Task',
  status: 'todo',
  priority: 'medium',
  tags: [],
  createdAt: 1,
  ...overrides,
});

test('deadlines count calendar days from the day on the device', () => {
  expect(deadlineDays('2026-11-09', now)).toBe(0);
  expect(deadlineDays('2026-11-08', now)).toBe(-1);
  expect(deadlineDays('2026-11-09T00:00:00', now)).toBe(0);
  expect(deadlineDays('2026-11-10', now)).toBe(1);
  expect(deadlineDays('invalid', now)).toBeNull();
  expect(deadlineDays(undefined, now)).toBeNull();
});

test('daily filters exclude completed and unscheduled work from overdue/upcoming', () => {
  expect(matchesFocus(task({ dueDate: '2026-11-08' }), 'overdue', now)).toBe(true);
  expect(matchesFocus(task({ dueDate: '2026-11-08', status: 'done' }), 'overdue', now)).toBe(false);
  expect(matchesFocus(task(), 'upcoming', now)).toBe(false);
  expect(matchesFocus(task({ dueDate: '2026-11-10' }), 'upcoming', now)).toBe(true);
  expect(matchesFocus(task({ dueDate: '2026-11-09' }), 'today', now)).toBe(true);
});

test('completed today follows midnight on the device and skips reopened tasks', () => {
  expect(
    matchesFocus(
      task({ status: 'done', completedAt: new Date(2026, 10, 9, 0, 10).toISOString() }),
      'completedToday',
      now,
    ),
  ).toBe(true);
  expect(
    matchesFocus(
      task({ status: 'done', completedAt: new Date(2026, 10, 8, 23, 59, 59).toISOString() }),
      'completedToday',
      now,
    ),
  ).toBe(false);
  expect(matchesFocus(task({ completedAt: new Date(2026, 10, 9, 0, 10).toISOString() }), 'completedToday', now)).toBe(
    false,
  );
});

test('deadline sorting puts overdue and upcoming incomplete work before unscheduled and done', () => {
  const tasks = [
    task({ id: 1, status: 'done', dueDate: '2026-10-01' }),
    task({ id: 2 }),
    task({ id: 3, dueDate: '2026-11-10' }),
    task({ id: 4, dueDate: '2026-11-01' }),
  ];
  expect(tasks.sort((a, b) => compareTodos(a, b, 'dueDate')).map(todo => todo.id)).toEqual([4, 3, 2, 1]);
});

test('all supported sorting choices use real task properties', () => {
  const a = task({ title: 'A', priority: 'high', status: 'todo', createdAt: 1 });
  const b = task({ title: 'B', priority: 'low', status: 'done', createdAt: 2 });
  expect(compareTodos(a, b, 'title')).toBeLessThan(0);
  expect(compareTodos(a, b, 'priority')).toBeLessThan(0);
  expect(compareTodos(a, b, 'status')).toBeLessThan(0);
  expect(compareTodos(a, b, 'recent')).toBeGreaterThan(0);
});

test('calendar input rejects rollover dates and preserves valid leap days', () => {
  expect(calendarDate('2024-02-29')).toBe(true);
  expect(calendarDate('2026-02-29')).toBe(false);
  expect(calendarDate('0000-01-01')).toBe(false);
  expect(deadlineDays('2026-02-30', '2026-03-01')).toBeNull();
});

test('days are counted right across a change to summer time', () => {
  expect(deadlineDays('2026-03-30', '2026-03-28')).toBe(2);
  expect(deadlineDays('2026-03-29', '2026-03-30')).toBe(-1);
  expect(matchesFocus(task({ status: 'done' }), 'completedToday', '2026-03-30')).toBe(false);
});

test('the matcher combines every filter and searches title, description, assignee and tags', () => {
  const candidate = task({ title: 'Release notes', priority: 'high', tags: ['docs'], dueDate: '2026-11-10' });
  const passes = (patch: Partial<TodoFilters>) =>
    createTodoMatcher({ ...DEFAULT_FILTERS, ...patch }, '2026-11-09', 'en')(candidate);
  expect(passes({})).toBe(true);
  expect(passes({ search: '  NOTES ' })).toBe(true);
  expect(passes({ search: 'docs', priority: 'high', tag: 'docs', dueDate: '2026-11-10', focus: 'upcoming' })).toBe(
    true,
  );
  expect(passes({ search: 'missing' })).toBe(false);
  expect(passes({ priority: 'low' })).toBe(false);
  expect(passes({ status: 'done' })).toBe(false);
  expect(passes({ tag: 'other' })).toBe(false);
  expect(passes({ dueDate: '2026-11-11' })).toBe(false);
});

test('sorting and search customize the view, but only panel filters are counted on the filter button', () => {
  expect(isViewCustomized(DEFAULT_FILTERS)).toBe(false);
  expect(isViewCustomized({ ...DEFAULT_FILTERS, sortBy: 'title' })).toBe(true);
  expect(countPanelFilters({ ...DEFAULT_FILTERS, search: 'a', sortBy: 'title', focus: 'today' })).toBe(0);
  expect(countPanelFilters({ ...DEFAULT_FILTERS, priority: 'high', dueDate: '2026-11-10' })).toBe(2);
});

test('a date field receives the day of a stored deadline', () => {
  expect(dueDateInputValue(undefined)).toBe('');
  expect(dueDateInputValue('2026-11-09')).toBe('2026-11-09');
  expect(dueDateInputValue('2026-11-09T00:00:00')).toBe('2026-11-09');
});
