import type { SprintItem, TaskItem } from '@/features/task-management';
import { getTaskSprintIds, hasSameSprints, normalizeSprintIds, withSprintIds } from '../sprintMembership';

const task = (extra: Partial<TaskItem>) => ({ id: 1, title: 'Task', ...extra }) as TaskItem;
const sprints = [
  { id: 1, name: 'One', status: 'planned' },
  { id: 2, name: 'Two', status: 'active' },
] as SprintItem[];

describe('getTaskSprintIds', () => {
  it('prefers the id list, then the sprint list, then the single sprint', () => {
    expect(getTaskSprintIds(task({ sprintIds: [3], sprints: [{ id: 2, name: 'Two' }], sprintId: 1 }))).toEqual([3]);
    expect(getTaskSprintIds(task({ sprintIds: [], sprints: [{ id: 2, name: 'Two' }], sprintId: 1 }))).toEqual([2]);
    expect(getTaskSprintIds(task({ sprintId: 1 }))).toEqual([1]);
    expect(getTaskSprintIds(task({ sprintId: null }))).toEqual([]);
  });
});

it('stores unique ids, newest sprint first', () => {
  expect(normalizeSprintIds([2, 10, 2, 9])).toEqual([10, 9, 2]);
});

it('compares memberships regardless of order and duplicates', () => {
  expect(hasSameSprints([1, 2, 2], [2, 1])).toBe(true);
  expect(hasSameSprints([1], [1, 2])).toBe(false);
});

describe('withSprintIds', () => {
  it('makes the active sprint the primary one', () => {
    expect(withSprintIds(task({}), [1, 2], sprints)).toMatchObject({
      sprintId: 2,
      sprintName: 'Two',
      sprintIds: [1, 2],
      sprints: [
        { id: 1, name: 'One', isCurrent: false },
        { id: 2, name: 'Two', isCurrent: true },
      ],
    });
  });

  it('clears the sprint fields for the backlog', () => {
    expect(withSprintIds(task({ sprintId: 1, sprintName: 'One' }), [], sprints)).toMatchObject({
      sprintId: null,
      sprintName: null,
      sprintIds: [],
      sprints: [],
    });
  });
});
