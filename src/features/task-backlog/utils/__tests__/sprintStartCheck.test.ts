import type { SprintItem, TaskItem } from '@/features/task-management';
import { describeSprintStart, sprintStartWarnings } from '../sprintStartCheck';

const sprint = { id: 1, name: 'Sprint 1', status: 'planned', productId: 1, capacityPoints: 5 } as SprintItem;
const task = (extra: Partial<TaskItem>) => ({ id: 1, title: 'Task', assigneeUserId: 7, ...extra }) as TaskItem;

describe('sprintStartWarnings', () => {
  it('is silent for a ready sprint', () => {
    expect(sprintStartWarnings(sprint, [task({ storyPoints: 5 })], 'en')).toEqual([]);
  });

  it('warns about an empty sprint', () => {
    expect(sprintStartWarnings(sprint, [], 'en')).toHaveLength(1);
  });

  it('warns about missing owners, missing estimates and too much work', () => {
    const tasks = [task({ assigneeUserId: null, storyPoints: 8 }), task({ storyPoints: null })];
    expect(sprintStartWarnings(sprint, tasks, 'en')).toHaveLength(3);
    expect(sprintStartWarnings({ ...sprint, capacityPoints: 0 }, tasks, 'en')).toHaveLength(2);
  });
});

it('describes the start with one line per known fact, warnings last', () => {
  expect(describeSprintStart(sprint, null, [], 'en').split('\n')).toHaveLength(1);
  const lines = describeSprintStart(
    { ...sprint, goal: 'Ship it', startDate: '2026-06-01' },
    { ...sprint, name: 'Sprint 0' },
    ['careful'],
    'en',
  ).split('\n');
  expect(lines).toHaveLength(5);
  expect(lines[1]).toContain('Ship it');
  expect(lines[3]).toContain('Sprint 0');
  expect(lines[4]).toBe('careful');
});
