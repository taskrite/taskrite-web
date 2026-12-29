import type { SprintItem } from '../../../api/taskData';
import { buildSprintPatch, normalizeSprintIds } from '../taskSprintPatch';

const sprints = [
  { id: 1, name: 'First' },
  { id: 2, name: 'Second' },
] as SprintItem[];

test('sprint ids are saved once each, newest first', () => {
  expect(normalizeSprintIds([1, 3, 1, 2])).toEqual([3, 2, 1]);
});

test('the active sprint becomes the primary one, otherwise the newest', () => {
  expect(buildSprintPatch({ sprintRevision: 4 }, [2, 1], sprints, 1)).toEqual({
    sprintRevision: 5,
    sprintId: 1,
    sprintName: 'First',
    sprintIds: [2, 1],
    sprints: [
      { id: 2, name: 'Second', isCurrent: false },
      { id: 1, name: 'First', isCurrent: true },
    ],
  });
  expect(buildSprintPatch({}, [2, 1], sprints, undefined)).toMatchObject({ sprintRevision: 1, sprintId: 2 });
});

test('no sprint, or one the board does not know, leaves the task without a primary sprint', () => {
  expect(buildSprintPatch({}, [], sprints, 1)).toMatchObject({ sprintId: null, sprintName: null, sprints: [] });
  expect(buildSprintPatch({}, [9], sprints, 1)).toMatchObject({ sprintId: null, sprintIds: [9], sprints: [] });
});
