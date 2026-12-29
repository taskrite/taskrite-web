import type { TaskItem } from '@/features/task-management';
import { filterTasks, hasActiveFilters, hidesTasks, type BacklogTaskFilters } from '../taskFilters';

const NO_FILTERS: BacklogTaskFilters = {
  search: '',
  priority: 'all',
  status: 'all',
  assignee: 'all',
  readiness: 'all',
  sort: 'manual',
};
const tasks = [
  { id: 11, title: 'Login page', priority: 'low', status: 'todo', assignee: 'Ada', dueDate: '2026-06-20' },
  { id: 12, title: 'Invoice', priority: 'critical', status: 'todo', openBlockerCount: 1, storyPoints: 3 },
  {
    id: 13,
    title: 'Search',
    priority: 'high',
    status: 'production',
    assignee: ' ',
    dueDate: '2026-06-01',
    storyPoints: 8,
  },
] as TaskItem[];
const isDone = (task: TaskItem) => task.status === 'production';
const filter = (filters: Partial<BacklogTaskFilters>) =>
  filterTasks(tasks, { ...NO_FILTERS, ...filters }, isDone).map(task => task.id);

it('knows when tasks may be hidden; sorting hides nothing', () => {
  expect(hidesTasks({ ...NO_FILTERS, search: '  ' })).toBe(false);
  expect(hidesTasks({ ...NO_FILTERS, readiness: 'ready' })).toBe(true);
  expect(hidesTasks({ ...NO_FILTERS, sort: 'dueDate' })).toBe(false);
  expect(hasActiveFilters({ ...NO_FILTERS, sort: 'dueDate' })).toBe(true);
  expect(hasActiveFilters(NO_FILTERS)).toBe(false);
});

describe('filterTasks', () => {
  it('searches title, id, priority and assignee', () => {
    expect(filter({ search: ' LOGIN ' })).toEqual([11]);
    expect(filter({ search: '12' })).toEqual([12]);
    expect(filter({ search: 'high' })).toEqual([13]);
    expect(filter({ search: 'ada' })).toEqual([11]);
  });

  it('filters by status', () => {
    expect(filter({ status: 'open' })).toEqual([11, 12]);
    expect(filter({ status: 'done' })).toEqual([13]);
    expect(filter({ status: 'blocked' })).toEqual([12]);
  });

  it('treats a blank assignee as unassigned', () => {
    expect(filter({ assignee: 'assigned' })).toEqual([11]);
    expect(filter({ assignee: 'unassigned' })).toEqual([12, 13]);
  });

  it('sorts with missing values last', () => {
    expect(filter({ sort: 'manual' })).toEqual([11, 12, 13]);
    expect(filter({ sort: 'dueDate' })).toEqual([13, 11, 12]);
    expect(filter({ sort: 'priority' })).toEqual([12, 13, 11]);
    expect(filter({ sort: 'storyPoints' })).toEqual([13, 12, 11]);
  });
});
