import { buildDuplicateTaskPayload } from '../duplicateTask';
import type { TaskItem } from '@/features/task-management/api/taskData';

test('copies content and planning into a new task with a marked title', () => {
  const task = {
    id: 9,
    productId: 1,
    title: ' Login OTP ',
    description: 'Body',
    productColumnId: 5,
    priority: 'high',
    assignee: 'Ada',
    assigneeId: 3,
    assigneePrincipalId: 11,
    dueDate: '2026-12-20',
    tags: 'auth, ui ,',
    sprints: [{ id: 3, name: 'Sprint 2' }],
    storyPoints: 5,
    taskType: 'story',
    parentTaskId: 2,
    acceptanceCriteria: '- works',
  } as unknown as TaskItem;
  expect(buildDuplicateTaskPayload(task, 1, '(copy)')).toEqual({
    productId: 1,
    title: 'Login OTP (copy)',
    description: 'Body',
    productColumnId: 5,
    priority: 'high',
    assignee: 'Ada',
    assigneeId: 3,
    assigneePrincipalId: 11,
    dueDate: '2026-12-20',
    tags: ['auth', 'ui'],
    sprintIds: [3],
    storyPoints: 5,
    taskType: 'story',
    parentTaskId: 2,
    acceptanceCriteria: '- works',
  });
});

test('keeps the title within the limit and copies an unplanned task without sprints', () => {
  const task = {
    id: 1,
    productId: 1,
    title: 'x'.repeat(200),
    description: '',
    priority: 'low',
    assignee: '',
    dueDate: '',
    tags: [],
  } as unknown as TaskItem;
  const payload = buildDuplicateTaskPayload(task, 1, '(kopya)');
  expect(payload.title).toHaveLength(200);
  expect(payload).toMatchObject({ sprintIds: [], dueDate: null, tags: [], assigneeId: null });
});
