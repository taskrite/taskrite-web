import type { TaskItem } from '@/features/task-management';
import { planSectionMove, planSprintMove } from '../planningAssignments';

describe('planSprintMove', () => {
  it('adds an unscheduled task to a sprint', () => {
    expect(planSprintMove([], null, 3)).toEqual([3]);
  });

  it('preserves unrelated memberships when moving between sprints', () => {
    expect(planSprintMove([1, 4], 1, 2)).toEqual([4, 2]);
  });

  it('removes every membership when moving to backlog', () => {
    expect(planSprintMove([1, 4], 1, null)).toEqual([]);
  });

  it('removes the virtual backlog sprint membership', () => {
    expect(planSprintMove([9], 9, 2)).toEqual([2]);
  });
});

describe('planSectionMove', () => {
  const task = { id: 1, title: 'Task', sprintIds: [4, 1] } as TaskItem;
  const section = (id: string, sprintId: number) => ({ id, sprintId, title: id, subtitle: '', status: 'planned' });

  it('replaces the source sprint with the target sprint', () => {
    expect(planSectionMove(task, section('sprint-1', 1), section('sprint-2', 2))).toEqual([4, 2]);
  });

  it('means no sprint at all for the backlog, even when the backlog has a sprint row', () => {
    expect(planSectionMove(task, section('sprint-1', 1), section('backlog', 9))).toEqual([]);
  });
});
