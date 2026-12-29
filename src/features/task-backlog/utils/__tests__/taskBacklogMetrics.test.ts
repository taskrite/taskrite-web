import { buildSectionMetrics, buildSprintPortfolioStats } from '../taskBacklogMetrics';
import type { SprintItem, TaskItem } from '@/features/task-management';

function task(overrides: Partial<TaskItem>): TaskItem {
  return {
    id: overrides.id ?? 1,
    productId: 1,
    title: overrides.title ?? 'Task',
    description: '',
    status: overrides.status ?? 'todo',
    priority: overrides.priority ?? 'medium',
    assignee: overrides.assignee ?? '',
    tags: [],
    comments: [],
    attachments: [],
    storyPoints: overrides.storyPoints ?? null,
    dueDate: overrides.dueDate ?? '',
    createdAt: overrides.createdAt ?? '2026-09-01',
  };
}

function sprint(overrides: Partial<SprintItem>): SprintItem {
  return {
    id: overrides.id ?? 1,
    productId: 1,
    name: overrides.name ?? 'Sprint',
    status: overrides.status ?? 'planned',
    isBacklog: overrides.isBacklog,
    capacityPoints: overrides.capacityPoints ?? null,
  };
}

describe('taskBacklogMetrics', () => {
  it('builds section progress, capacity and workload counters', () => {
    const tasks = [
      task({ id: 1, status: 'production', storyPoints: 5, dueDate: '2026-09-01', assignee: 'Ada' }),
      task({ id: 2, status: 'todo', storyPoints: 3, dueDate: '2026-09-30', assignee: '' }),
      task({ id: 3, status: 'todo', storyPoints: null, dueDate: '2026-09-05', assignee: 'Deniz' }),
    ];

    const metrics = buildSectionMetrics(
      { sprint: { capacityPoints: 10 } },
      tasks,
      item => item.status === 'production',
      new Date('2026-09-10T00:00:00'),
    );

    expect(metrics.progress).toBe(33);
    expect(metrics.usedPoints).toBe(8);
    expect(metrics.capacityRatio).toBe(80);
    expect(metrics.unassignedCount).toBe(1);
    expect(metrics.overdueCount).toBe(1);
    expect(metrics.openCount).toBe(2);
  });

  it('ignores backlog when building sprint portfolio stats', () => {
    const stats = buildSprintPortfolioStats([
      sprint({ id: 1, name: 'Backlog', isBacklog: true, status: 'active' }),
      sprint({ id: 2, status: 'active' }),
      sprint({ id: 3, status: 'planned' }),
      sprint({ id: 4, status: 'completed' }),
    ]);

    expect(stats).toEqual({ total: 3, active: 1, planned: 1, completed: 1 });
  });

  it('evaluates column completion once per loaded task and preserves invalid-date counters', () => {
    const tasks = [
      task({ id: 1, status: 'production', dueDate: '2026-01-01', storyPoints: 3 }),
      task({ id: 2, dueDate: '2026-02-30', assignee: '  ' }),
      task({ id: 3, dueDate: '2026-01-01', assignee: 'Ada', storyPoints: 2 }),
    ];
    const completed = jest.fn((item: TaskItem) => item.status === 'production');
    expect(
      buildSectionMetrics({ sprint: { capacityPoints: 0 } }, tasks, completed, new Date('2026-11-09T00:00:00')),
    ).toEqual({
      progress: 33,
      usedPoints: 5,
      capacityPoints: 0,
      capacityRatio: null,
      unassignedCount: 2,
      overdueCount: 1,
      storyPoints: 5,
      openCount: 2,
    });
    expect(completed).toHaveBeenCalledTimes(tasks.length);
  });
});
