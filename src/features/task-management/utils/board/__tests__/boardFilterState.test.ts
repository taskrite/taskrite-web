import type { ProductColumn } from '../../../types';
import {
  assigneeSelectionLabel,
  buildActiveFilterChips,
  clearAdvancedFilters,
  clearBoardFilter,
  countAdvancedFilters,
} from '../boardFilterState';
import { EMPTY_BOARD_FILTER, type BoardFilter } from '../boardViews';

const everything: BoardFilter = {
  search: 'login',
  assignee: '',
  assignees: ['ada'],
  priority: 'high',
  status: 'review',
  columnId: 7,
  due: 'overdue',
  epic: 4,
  myTasks: true,
  blocked: true,
};
const context = {
  locale: 'en',
  t: (key: string) => key,
  columns: [{ id: 7, columnLabel: 'QA' }] as ProductColumn[],
  assigneeOptions: [{ value: 'ada', label: 'Ada Lovelace' }],
  epicOptions: [{ id: 4, title: 'Checkout' }],
  getColumnStatusLabel: (status: string) => `status:${status}`,
};

test('lists one chip per active filter in a fixed order', () => {
  expect(buildActiveFilterChips(EMPTY_BOARD_FILTER, context)).toEqual([]);
  const chips = buildActiveFilterChips(everything, context);
  expect(chips.map(chip => chip.key)).toEqual([
    'search',
    'assignees',
    'priority',
    'status',
    'columnId',
    'due',
    'epic',
    'myTasks',
    'blocked',
  ]);
  expect(chips.slice(0, 5).map(chip => chip.label)).toEqual(['"login"', 'Ada Lovelace', 'High', 'status:review', 'QA']);
  expect(chips[6].label).toContain('Checkout');
});

test('falls back to raw values for a column or epic that is no longer listed', () => {
  const chips = buildActiveFilterChips(
    { ...EMPTY_BOARD_FILTER, columnId: 99, epic: 12 },
    { ...context, columns: [], epicOptions: [] },
  );
  expect(chips[0].label).toBe('99');
  expect(chips[1].label).toContain('#12');
});

test('names one selected person and counts several', () => {
  expect(assigneeSelectionLabel(['ada'], context.assigneeOptions, context.t)).toBe('Ada Lovelace');
  expect(assigneeSelectionLabel(['gone'], context.assigneeOptions, context.t)).toBe('gone');
  expect(assigneeSelectionLabel(['ada', 'gone'], context.assigneeOptions, context.t)).toBe('2 taskManagement.persons');
});

test('clears one filter, or only the ones of the filters menu', () => {
  expect(clearBoardFilter(everything, 'assignees')).toEqual({ ...everything, assignees: [] });
  expect(clearBoardFilter(everything, 'myTasks')).toEqual({ ...everything, myTasks: false });
  expect(countAdvancedFilters(everything)).toBe(5);
  const cleared = clearAdvancedFilters(everything);
  expect(countAdvancedFilters(cleared)).toBe(0);
  expect(cleared).toMatchObject({ search: 'login', assignees: ['ada'], myTasks: true, blocked: false });
});
