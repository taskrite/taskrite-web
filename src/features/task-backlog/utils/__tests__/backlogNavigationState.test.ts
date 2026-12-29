import {
  clearBacklogFilterQuery,
  mergeBacklogPages,
  readBacklogQuery,
  readBacklogTaskId,
  readBacklogTransient,
  updateBacklogQuery,
} from '../backlogNavigationState';

test('shareable backlog state survives URL round trips and ignores invalid values', () => {
  const query =
    '?tab=sprints&q=security&priority=high&status=open&assignee=assigned&readiness=unestimated&sort=storyPoints&section=sprint-12';
  expect(readBacklogQuery(query)).toEqual({
    tab: 'sprints',
    search: 'security',
    priority: 'high',
    status: 'open',
    assignee: 'assigned',
    readiness: 'unestimated',
    sort: 'storyPoints',
    section: 'sprint-12',
  });
  expect(readBacklogQuery('?tab=bad&priority=secret&section=../../other')).toMatchObject({
    tab: 'backlog',
    priority: 'all',
    section: 'backlog',
  });
  expect(readBacklogQuery('?readiness=everything').readiness).toBe('all');
  expect(updateBacklogQuery('?readiness=ready', 'readiness', 'all')).toBe('');
  expect(readBacklogQuery(`?q=${'x'.repeat(300)}`).search).toHaveLength(200);
  expect(updateBacklogQuery('?tab=sprints&backlogTaskId=42', 'priority', 'high')).toContain('backlogTaskId=42');
  expect(updateBacklogQuery('?priority=high', 'priority', 'all')).toBe('');
});

test('transient state is product scoped and safely validated', () => {
  const raw = JSON.stringify({
    productId: 8,
    expandedSections: { backlog: false, 'sprint-4': true, bad: true },
    groupPages: { backlog: 3, 'sprint-4': 2, bad: 9, 'sprint-5': -1 },
    scrollTop: 420,
  });
  expect(readBacklogTransient(raw, 8)).toEqual({
    productId: 8,
    expandedSections: { backlog: false, 'sprint-4': true },
    groupPages: { backlog: 3, 'sprint-4': 2 },
    scrollTop: 420,
  });
  expect(readBacklogTransient(raw, 9)).toBeNull();
  expect(readBacklogTransient('{', 8)).toBeNull();
});

test('pagination merge retains the first occurrence of each task', () => {
  expect(
    mergeBacklogPages([
      [{ id: 1 }, { id: 2 }],
      [{ id: 2 }, { id: 3 }],
    ]),
  ).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
});

test('clearing the filters keeps the tab, the section and unrelated parameters', () => {
  expect(
    clearBacklogFilterQuery('?tab=sprints&q=pay&priority=high&sort=dueDate&section=sprint-4&backlogTaskId=7'),
  ).toBe('tab=sprints&section=sprint-4&backlogTaskId=7');
});

test('only a positive whole number opens a task', () => {
  expect(readBacklogTaskId('?backlogTaskId=42')).toBe(42);
  expect(readBacklogTaskId('?backlogTaskId=0')).toBeNull();
  expect(readBacklogTaskId('?backlogTaskId=4.5')).toBeNull();
  expect(readBacklogTaskId('')).toBeNull();
});
