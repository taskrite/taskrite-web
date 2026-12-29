import type { Task } from '../../../types';
import { buildTaskCreatePayload, buildTaskEditPayload, draftSprintIds, hasUnsavedTaskDraft } from '../taskEditorDraft';

const editingTask = { id: 3, sprintIds: [1, 2], branchName: 'feature/x', backlogOrder: 4 } as unknown as Task;

test('only a changed field counts as unsaved work; an empty and a missing value are the same', () => {
  expect(hasUnsavedTaskDraft({ title: 'A', dueDate: '' }, { title: 'A' })).toBe(false);
  expect(hasUnsavedTaskDraft({ title: 'B' }, { title: 'A' })).toBe(true);
  expect(hasUnsavedTaskDraft({ sprintIds: [1] }, { sprintIds: [2] })).toBe(true);
});

test('an explicit sprint choice wins over the active sprint, also when it is empty', () => {
  expect(draftSprintIds({ sprintIds: [] }, 7)).toEqual([]);
  expect(draftSprintIds({}, 7)).toEqual([7]);
  expect(draftSprintIds({}, null)).toEqual([]);
});

test('an edit leaves unchanged sprints out and keeps the branch and the backlog position', () => {
  const draft = { title: 'A', revision: '0x01', sprintRevision: 2, tags: 'one, two' };
  expect(buildTaskEditPayload(draft, editingTask, 9, [2, 1])).toMatchObject({
    productId: 9,
    title: 'A',
    description: '',
    priority: 'medium',
    assigneeId: null,
    dueDate: null,
    tags: ['one', 'two'],
    sprintIds: undefined,
    expectedSprintRevision: 2,
    expectedRevision: '0x01',
    branchName: 'feature/x',
    backlogOrder: 4,
  });
  expect(buildTaskEditPayload(draft, editingTask, 9, [2]).sprintIds).toEqual([2]);
});

test('a new task defaults its type and always names its sprints', () => {
  const payload = buildTaskCreatePayload({ title: 'A' }, 9, []);
  expect(payload).toMatchObject({ productId: 9, title: 'A', taskType: 'task', sprintIds: [], storyPoints: null });
  expect(payload).not.toHaveProperty('expectedRevision');
});
