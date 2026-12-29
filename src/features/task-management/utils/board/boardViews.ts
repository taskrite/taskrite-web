import type { Filter, ProductColumn } from '../../types';
import { UNASSIGNED_FILTER_VALUE } from '../taskAssignee';
import { parseGroupBy, type BoardGroupBy } from './boardLanes';

// Board/list views live in the URL, so a view is bookmarkable and shareable without new browser
// storage. Only non-personal filters are encoded: no free-text search and no assignee names
// (those would end up in history, logs and Referer headers).

export type BoardFilter = Filter & { assignees: string[] };
export type BoardViewMode = 'board' | 'list' | 'gantt';

export const EMPTY_BOARD_FILTER: BoardFilter = {
  priority: '',
  assignee: '',
  assignees: [],
  search: '',
  status: '',
  columnId: '',
  due: '',
  myTasks: false,
  epic: '',
  blocked: false,
};

const PRIORITIES = new Set(['critical', 'high', 'medium', 'low']);
const DUES = new Set(['overdue', 'today', 'week', 'none']);
const STATUSES = new Set<ProductColumn['status']>(['todo', 'inprogress', 'review', 'done']);
const MODES = new Set<BoardViewMode>(['board', 'list', 'gantt']);
/** Query keys owned by the board; everything else in the URL (taskId, newTask...) is left alone. */
const BOARD_QUERY_KEYS = [
  'view',
  'group',
  'priority',
  'due',
  'mine',
  'unassigned',
  'status',
  'column',
  'epic',
  'blocked',
] as const;

export function boardStateFromQuery(search: string): { filter: BoardFilter; mode: BoardViewMode; group: BoardGroupBy } {
  const query = new URLSearchParams(search);
  const priority = query.get('priority') ?? '';
  const due = query.get('due') ?? '';
  const status = query.get('status') ?? '';
  const column = Number(query.get('column'));
  const epic = query.get('epic');
  const epicId = Number(epic);
  const mode = query.get('view') as BoardViewMode;
  return {
    mode: MODES.has(mode) ? mode : 'board',
    group: parseGroupBy(query.get('group')),
    filter: {
      ...EMPTY_BOARD_FILTER,
      priority: PRIORITIES.has(priority) ? priority : '',
      due: DUES.has(due) ? (due as BoardFilter['due']) : '',
      status: STATUSES.has(status as ProductColumn['status']) ? (status as ProductColumn['status']) : '',
      columnId: Number.isSafeInteger(column) && column > 0 ? column : '',
      epic: epic === 'none' ? 'none' : Number.isSafeInteger(epicId) && epicId > 0 ? epicId : '',
      myTasks: query.get('mine') === '1',
      blocked: query.get('blocked') === '1',
      assignees: query.get('unassigned') === '1' ? [UNASSIGNED_FILTER_VALUE] : [],
    },
  };
}

/** Returns the full query string with board keys rewritten and unrelated keys preserved. */
export function boardStateToQuery(
  search: string,
  filter: BoardFilter,
  mode: BoardViewMode,
  group: BoardGroupBy = 'none',
): string {
  const query = new URLSearchParams(search);
  BOARD_QUERY_KEYS.forEach(key => query.delete(key));
  if (mode !== 'board') query.set('view', mode);
  if (group !== 'none') query.set('group', group);
  if (filter.priority) query.set('priority', filter.priority);
  if (filter.due) query.set('due', filter.due);
  if (filter.myTasks) query.set('mine', '1');
  if (filter.blocked) query.set('blocked', '1');
  if (filter.assignees.length === 1 && filter.assignees[0] === UNASSIGNED_FILTER_VALUE) query.set('unassigned', '1');
  if (filter.status) query.set('status', filter.status);
  if (typeof filter.columnId === 'number') query.set('column', String(filter.columnId));
  if (filter.epic) query.set('epic', String(filter.epic));
  const text = query.toString();
  return text ? `?${text}` : '';
}
