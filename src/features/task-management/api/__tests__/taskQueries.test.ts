import { taskQueryKeys } from '../taskQueries';

describe('task query keys', () => {
  it('scopes task lists by product and sprint filter', () => {
    expect(taskQueryKeys.tasks(42, true)).toEqual([
      'task-management',
      'product',
      42,
      'tasks',
      { currentSprintOnly: true },
    ]);
  });

  it('groups detail server state under stable task keys', () => {
    expect(taskQueryKeys.comments(7)).toEqual(['task-management', 'detail', 7, 'comments']);
    expect(taskQueryKeys.notes(7)).toEqual(['task-management', 'detail', 7, 'notes']);
    expect(taskQueryKeys.history(null)).toEqual(['task-management', 'detail', 'no-task', 'history']);
    expect(taskQueryKeys.subtasks(7)).toEqual(['task-management', 'detail', 7, 'subtasks']);
  });

  it('scopes sprint lists by product', () => {
    expect(taskQueryKeys.sprints(42)).toEqual(['task-management', 'product', 42, 'sprints']);
  });
});
