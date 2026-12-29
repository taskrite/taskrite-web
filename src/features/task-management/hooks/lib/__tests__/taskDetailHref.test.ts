import { buildTaskDetailHref } from '../taskDetailHref';
import { taskHref } from '../../../utils/taskKey';

const board = { pathname: '/crm/task-management', search: '?view=list' };

test('links to the task page of the product, or to the board when no product is known', () => {
  expect(buildTaskDetailHref(5, 2, board)).toBe(taskHref(5, 2));
  expect(buildTaskDetailHref(5, null, board)).toBe('/crm/task-management?taskId=5');
});

test('from the backlog the link carries the way back without the task that is open there', () => {
  const href = buildTaskDetailHref(5, null, {
    pathname: '/crm/task-backlog',
    search: '?tab=epics&backlogTaskId=5',
  });
  expect(new URL(href, 'https://example.test').searchParams.get('returnTo')).toBe('/crm/task-backlog?tab=epics');
  expect(buildTaskDetailHref(5, null, { pathname: '/crm/task-backlog', search: '?backlogTaskId=5' })).toBe(
    `/crm/task-management?taskId=5&returnTo=${encodeURIComponent('/crm/task-backlog')}`,
  );
});
