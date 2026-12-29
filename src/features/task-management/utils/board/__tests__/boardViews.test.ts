import { boardStateFromQuery, boardStateToQuery, EMPTY_BOARD_FILTER } from '../boardViews';
import { UNASSIGNED_FILTER_VALUE } from '../../taskAssignee';

test('round-trips the board view through the URL and keeps unrelated parameters', () => {
  const filter = { ...EMPTY_BOARD_FILTER, priority: 'high', due: 'week' as const, myTasks: true, columnId: 3 };
  const search = boardStateToQuery('?taskId=12&priority=low', filter, 'list');
  expect(search).toBe('?taskId=12&view=list&priority=high&due=week&mine=1&column=3');
  expect(boardStateFromQuery(search)).toEqual({ mode: 'list', group: 'none', filter });
  expect(boardStateToQuery('', filter, 'board', 'assignee')).toContain('group=assignee');
  expect(boardStateFromQuery('?group=priority').group).toBe('priority');
  expect(boardStateFromQuery('?group=secret').group).toBe('none');
});

test('never writes personal data and ignores invalid values', () => {
  const filter = { ...EMPTY_BOARD_FILTER, search: 'Ayşe login', assignees: ['Ayşe Yılmaz'] };
  expect(boardStateToQuery('', filter, 'board')).toBe('');
  expect(boardStateFromQuery('?priority=urgent&due=yesterday&column=-1&view=table&status=x').filter).toEqual(
    EMPTY_BOARD_FILTER,
  );
  expect(boardStateFromQuery('?view=gantt').mode).toBe('gantt');
});

test('unassigned is a shareable flag', () => {
  const filter = { ...EMPTY_BOARD_FILTER, assignees: [UNASSIGNED_FILTER_VALUE] };
  expect(boardStateToQuery('', filter, 'board')).toBe('?unassigned=1');
  expect(boardStateFromQuery('?unassigned=1').filter.assignees).toEqual([UNASSIGNED_FILTER_VALUE]);
});

test('overdue view leaves finished work out, like the card badge', () => {
  const { filterTaskBoardTasks } = require('../boardSelectors');
  const columns = [
    {
      id: 1,
      productId: 1,
      columnName: 'todo',
      columnLabel: 'Todo',
      columnOrder: 0,
      icon: '',
      color: '',
      status: 'todo',
      isDefault: true,
    },
    {
      id: 4,
      productId: 1,
      columnName: 'done',
      columnLabel: 'Done',
      columnOrder: 3,
      icon: '',
      color: '',
      status: 'done',
      isDefault: true,
    },
  ];
  const task = (id: number, productColumnId: number) => ({
    id,
    title: `T${id}`,
    priority: 'medium',
    productColumnId,
    dueDate: '2020-01-01',
  });
  const visible = filterTaskBoardTasks([task(1, 1), task(2, 4)], { ...EMPTY_BOARD_FILTER, due: 'overdue' }, columns);
  expect(visible.map((item: { id: number }) => item.id)).toEqual([1]);
});

test('keeps the epic filter in the URL', () => {
  const filter = { ...EMPTY_BOARD_FILTER, epic: 42 };
  expect(boardStateToQuery('', filter, 'board')).toBe('?epic=42');
  expect(boardStateFromQuery('?epic=42').filter.epic).toBe(42);
  expect(boardStateFromQuery('?epic=none').filter.epic).toBe('none');
  expect(boardStateFromQuery('?epic=-3').filter.epic).toBe('');
  expect(boardStateFromQuery('?epic=abc').filter.epic).toBe('');
});

test('keeps the blocked quick filter in the URL', () => {
  const filter = { ...EMPTY_BOARD_FILTER, blocked: true };
  expect(boardStateToQuery('', filter, 'board')).toBe('?blocked=1');
  expect(boardStateFromQuery('?blocked=1').filter.blocked).toBe(true);
  expect(boardStateFromQuery('?blocked=yes').filter.blocked).toBe(false);
});
