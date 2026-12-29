import {
  buildFilterAssigneeOptions,
  buildTaskBoardStats,
  filterTaskBoardTasks,
  groupTasksByColumn,
  selectSprintScopedTasks,
  taskBelongsToSprint,
} from '../boardSelectors';
import type { ProductColumn, ProjectUserOption, Task } from '@/features/task-management/types';
import { UNASSIGNED_FILTER_VALUE } from '../../taskAssignee';

const columns = [
  {
    id: 1,
    productId: 1,
    columnName: 'todo',
    columnLabel: 'Todo',
    columnOrder: 1,
    icon: '',
    color: 'blue',
    status: 'todo',
    isDefault: true,
  },
  {
    id: 2,
    productId: 1,
    columnName: 'review',
    columnLabel: 'Review',
    columnOrder: 2,
    icon: '',
    color: 'purple',
    status: 'review',
    isDefault: false,
  },
] satisfies ProductColumn[];

const baseTask = {
  productId: 1,
  title: 'Task',
  description: '',
  status: 'todo',
  priority: 'medium',
  assignee: '',
  dueDate: '',
  createdAt: '',
  tags: '',
  comments: [],
  attachments: [],
} satisfies Omit<Task, 'id'>;

const tasks = [
  { ...baseTask, id: 1, title: 'Write API docs', priority: 'high', assignee: 'Ada', productColumnId: 1, sprintId: 10 },
  {
    ...baseTask,
    id: 2,
    title: 'Review branch',
    priority: 'medium',
    assignee: 'Grace',
    status: 'review',
    sprintIds: [10],
  },
  { ...baseTask, id: 3, title: 'Backlog item', priority: 'low', assignee: 'Linus', productColumnId: 1, sprintId: 20 },
  {
    ...baseTask,
    id: 4,
    title: 'Ship release',
    priority: 'high',
    assignee: 'Ada',
    productColumnId: 2,
    sprints: [{ id: 10, name: 'Sprint 10' }],
  },
] satisfies Task[];

describe('task-management board selectors', () => {
  it('preserves grouping order, references, duplicate IDs/names and undefined-only legacy fallback', () => {
    const unusualColumns: ProductColumn[] = [
      { ...columns[0], id: 1, columnName: 'todo' },
      { ...columns[1], id: 2, columnName: 'review' },
      { ...columns[0], id: 1, columnName: 'review' },
      { ...columns[1], id: 3, columnName: 'review' },
    ];
    const unusualTasks: Task[] = [
      { ...baseTask, id: 1, productColumnId: 1, status: 'todo' },
      { ...baseTask, id: 2, status: 'review' },
      { ...baseTask, id: 3, productColumnId: null as unknown as number, status: 'review' },
      { ...baseTask, id: 4, productColumnId: 999, status: 'review' },
      { ...baseTask, id: 5, status: 'todo' },
    ];
    const grouped = groupTasksByColumn(unusualTasks, unusualColumns);
    expect(grouped[1]).toEqual([unusualTasks[0], unusualTasks[1]]);
    expect(grouped[2]).toEqual([unusualTasks[1]]);
    expect(grouped[3]).toEqual([unusualTasks[1]]);
    expect(grouped[1][0]).toBe(unusualTasks[0]);
    expect(groupTasksByColumn(unusualTasks, [])).toEqual({});
  });

  it('matches reference grouping and stats for 100/500/1000/5000 tasks and multiple column counts', () => {
    for (const count of [100, 500, 1000, 5000]) {
      for (const columnCount of [5, 20]) {
        const manyColumns: ProductColumn[] = Array.from({ length: columnCount }, (_, i) => ({
          ...columns[0],
          id: i + 1,
          columnName: i % 3 === 0 ? 'todo' : `state-${i}`,
          status: i % 3 === 0 ? 'done' : 'todo',
        }));
        const manyTasks: Task[] = Array.from({ length: count }, (_, i) =>
          Object.freeze({
            ...baseTask,
            id: i + 1,
            productColumnId: i % 5 === 0 ? undefined : (i % (columnCount + 1)) + 1,
            status: 'todo' as const,
            storyPoints: i % 7 === 0 ? null : i % 8,
          }),
        );
        const reference: Record<number, Task[]> = {};
        for (const column of manyColumns)
          reference[column.id] = manyTasks.filter(
            task =>
              task.productColumnId === column.id ||
              (task.productColumnId === undefined && task.status === column.columnName),
          );
        const done = manyTasks.filter(
          task => manyColumns.find(column => column.id === task.productColumnId)?.status === 'done',
        );
        const grouped = groupTasksByColumn(manyTasks, manyColumns);
        expect(grouped).toEqual(reference);
        const stats = buildTaskBoardStats(manyTasks, manyColumns, grouped);
        expect(stats).toMatchObject({
          total: count,
          completed: done.length,
          open: count - done.length,
          totalStoryPoints: manyTasks.reduce((sum, task) => sum + (task.storyPoints ?? 0), 0),
          completedStoryPoints: done.reduce((sum, task) => sum + (task.storyPoints ?? 0), 0),
        });
        expect(stats.byColumn).toEqual(
          manyColumns.map(column => ({
            id: column.id,
            label: column.columnLabel,
            count: reference[column.id].length,
            storyPoints: reference[column.id].reduce((sum, task) => sum + (task.storyPoints ?? 0), 0),
          })),
        );
      }
    }
  });

  it('keeps first-match status semantics for duplicate IDs', () => {
    const duplicates: ProductColumn[] = [
      { ...columns[0], status: 'done' },
      { ...columns[0], status: 'todo' },
    ];
    const task = { ...baseTask, id: 1, productColumnId: 1, storyPoints: 3 };
    expect(
      filterTaskBoardTasks(
        [task],
        { priority: '', assignee: '', assignees: [], search: '', status: 'done' },
        duplicates,
      ),
    ).toEqual([task]);
    expect(buildTaskBoardStats([task], duplicates, groupTasksByColumn([task], duplicates))).toMatchObject({
      completed: 1,
      completedStoryPoints: 3,
    });
  });

  it('bounds task column reads independently of column count', () => {
    let reads = 0;
    const manyColumns = Array.from({ length: 100 }, (_, i) => ({ ...columns[0], id: i + 1 }));
    const manyTasks = Array.from({ length: 500 }, (_, i) => ({
      ...baseTask,
      id: i + 1,
      get productColumnId() {
        reads += 1;
        return 1;
      },
    }));
    const grouped = groupTasksByColumn(manyTasks, manyColumns);
    buildTaskBoardStats(manyTasks, manyColumns, grouped);
    expect(reads).toBeLessThanOrEqual(manyTasks.length * 4);
  });

  it('selects tasks that belong to the active sprint across backend shapes', () => {
    expect(taskBelongsToSprint(tasks[0], 10)).toBe(true);
    expect(taskBelongsToSprint(tasks[1], 10)).toBe(true);
    expect(taskBelongsToSprint(tasks[3], 10)).toBe(true);
    expect(selectSprintScopedTasks(tasks, { id: 10 }).map(task => task.id)).toEqual([1, 2, 4]);
    expect(selectSprintScopedTasks(tasks, null)).toEqual([]);
  });

  it('filters board tasks by priority, assignee, and search text', () => {
    expect(
      filterTaskBoardTasks(tasks, { priority: 'high', assignee: '', assignees: ['Ada'], search: 'ship' }).map(
        task => task.id,
      ),
    ).toEqual([4]);
    expect(
      filterTaskBoardTasks(tasks, { priority: '', assignee: '', assignees: [], search: 'API' }).map(task => task.id),
    ).toEqual([1]);
    expect(
      filterTaskBoardTasks(tasks, { priority: '', assignee: '', assignees: [], search: '#4' }).map(task => task.id),
    ).toEqual([4]);
  });

  it('filters workflow status through dynamic column mappings', () => {
    const customColumns = [
      ...columns,
      {
        id: 3,
        productId: 1,
        columnName: 'qa',
        columnLabel: 'QA',
        columnOrder: 3,
        icon: '',
        color: 'amber',
        status: 'review',
        isDefault: false,
      },
    ] satisfies ProductColumn[];
    const customTasks = [
      { ...baseTask, id: 10, title: 'Code review', productColumnId: 2 },
      { ...baseTask, id: 11, title: 'QA pass', productColumnId: 3 },
    ] satisfies Task[];

    expect(
      filterTaskBoardTasks(
        customTasks,
        { priority: '', assignee: '', assignees: [], search: '', status: 'review' },
        customColumns,
      ).map(task => task.id),
    ).toEqual([10, 11]);
  });

  it('groups tasks by explicit column id and legacy status fallback', () => {
    const grouped = groupTasksByColumn(tasks, columns);
    expect(grouped[1].map(task => task.id)).toEqual([1, 3]);
    expect(grouped[2].map(task => task.id)).toEqual([2, 4]);
  });

  it('updates grouping and story point totals when a task moves between custom columns with the same workflow status', () => {
    const customColumns = [
      {
        id: 7,
        productId: 1,
        columnName: 'dev',
        columnLabel: 'Development',
        columnOrder: 1,
        icon: '',
        color: 'blue',
        status: 'inprogress',
        isDefault: false,
      },
      {
        id: 8,
        productId: 1,
        columnName: 'qa',
        columnLabel: 'QA',
        columnOrder: 2,
        icon: '',
        color: 'amber',
        status: 'inprogress',
        isDefault: false,
      },
    ] satisfies ProductColumn[];
    const movedTasks = [
      { ...baseTask, id: 21, productColumnId: 8, storyPoints: 5, sprintId: 10 },
      { ...baseTask, id: 22, productColumnId: 7, storyPoints: 3, sprintId: 10 },
    ] satisfies Task[];
    const grouped = groupTasksByColumn(movedTasks, customColumns);
    const stats = buildTaskBoardStats(movedTasks, customColumns, grouped);

    expect(grouped[7].map(task => task.id)).toEqual([22]);
    expect(grouped[8].map(task => task.id)).toEqual([21]);
    expect(stats.byColumn).toEqual([
      { id: 7, label: 'Development', count: 1, storyPoints: 3 },
      { id: 8, label: 'QA', count: 1, storyPoints: 5 },
    ]);
  });

  it('builds board stats from already grouped tasks', () => {
    const scopedTasks = selectSprintScopedTasks(tasks, { id: 10 });
    const grouped = groupTasksByColumn(scopedTasks, columns);
    expect(buildTaskBoardStats(scopedTasks, columns, grouped)).toEqual({
      total: 3,
      completed: 0,
      open: 3,
      totalStoryPoints: 0,
      completedStoryPoints: 0,
      byColumn: [
        { id: 1, label: 'Todo', count: 1, storyPoints: 0 },
        { id: 2, label: 'Review', count: 2, storyPoints: 0 },
      ],
    });
  });

  it('builds unique assignee filter options from project users before task fallbacks', () => {
    const users = [
      { userId: 1, principalId: 1, name: 'Ada', username: 'ada', avatarUrl: 'ada.png', type: 'USER' },
      { userId: 2, principalId: 2, name: 'Grace', username: 'grace', type: 'USER' },
    ] satisfies ProjectUserOption[];

    expect(buildFilterAssigneeOptions(tasks, users)).toEqual([
      { value: UNASSIGNED_FILTER_VALUE, label: 'Unassigned' },
      { value: 'Ada', label: 'Ada', userId: 1, avatarUrl: 'ada.png', profileImageUrl: undefined },
      { value: 'Grace', label: 'Grace', userId: 2, avatarUrl: undefined, profileImageUrl: undefined },
      { value: 'Linus', label: 'Linus' },
    ]);
  });

  it('filters unassigned rows without confusing unresolved people with unassigned tasks', () => {
    const rows = [
      { ...baseTask, id: 1, assignee: '' },
      { ...baseTask, id: 2, assignee: 'Unknown' },
      { ...baseTask, id: 3, assignee: '-', assigneePrincipalId: 70 },
      { ...baseTask, id: 4, assignee: '', assigneeUserId: 4 },
      { ...baseTask, id: 5, assignee: 'Ada' },
    ];
    const filter = { priority: '', assignee: '', assignees: [UNASSIGNED_FILTER_VALUE], search: '' };
    expect(filterTaskBoardTasks(rows, filter).map(task => task.id)).toEqual([1, 2]);
    expect(
      filterTaskBoardTasks(rows, { ...filter, assignees: [UNASSIGNED_FILTER_VALUE, 'Ada'] }).map(task => task.id),
    ).toEqual([1, 2, 5]);
    expect(buildFilterAssigneeOptions(rows, []).filter(option => option.label === 'Unknown')).toEqual([]);
  });

  it('matches My tasks by principal/user identity, only falling back to names on legacy rows', () => {
    const rows = [
      { ...baseTask, id: 1, assignee: 'Old display name', assigneeUserId: 7 },
      { ...baseTask, id: 2, assignee: '', assigneePrincipalId: 70 },
      { ...baseTask, id: 3, assignee: 'Renamed', assigneeId: 7 },
      { ...baseTask, id: 4, assignee: 'Ada', assigneeUserId: 8 },
      { ...baseTask, id: 5, assignee: 'Ada', assigneeId: 7, assigneeType: 'TEAM' },
      { ...baseTask, id: 6, assignee: '' },
      { ...baseTask, id: 7, assignee: 'Ada', assigneePrincipalId: 80 },
      { ...baseTask, id: 8, assignee: 'ada.user' },
    ];
    const filter = {
      priority: '',
      assignee: '',
      assignees: [],
      search: '',
      myTasks: true,
      currentUserId: 7,
      currentUserPrincipalId: 70,
      currentUserNames: ['Ada', 'ada.user'],
    };
    expect(filterTaskBoardTasks(rows, filter).map(task => task.id)).toEqual([1, 2, 3, 8]);
    expect(
      filterTaskBoardTasks(rows, { priority: '', assignee: '', assignees: [], search: '', myTasks: true }),
    ).toEqual([]);
  });
});

describe('epic filter', () => {
  const tasks = [
    { ...baseTask, id: 1, parentTaskId: 10 },
    { ...baseTask, id: 2, parentTaskId: 11 },
    { ...baseTask, id: 3, parentTaskId: null },
  ] as Task[];
  const filter = { priority: '', assignee: '', assignees: [], search: '' };

  it('shows only the work of the chosen epic', () => {
    expect(filterTaskBoardTasks(tasks, { ...filter, epic: 10 }).map(task => task.id)).toEqual([1]);
  });

  it('shows the work outside any epic', () => {
    expect(filterTaskBoardTasks(tasks, { ...filter, epic: 'none' }).map(task => task.id)).toEqual([3]);
  });

  it('shows everything when no epic is chosen', () => {
    expect(filterTaskBoardTasks(tasks, { ...filter, epic: '' })).toHaveLength(3);
  });
});

it('shows only work waiting on an open blocker when the blocked filter is on', () => {
  const tasks = [
    { ...baseTask, id: 1, openBlockerCount: 2 },
    { ...baseTask, id: 2, openBlockerCount: 0 },
    { ...baseTask, id: 3 },
  ] as Task[];
  const filter = { priority: '', assignee: '', assignees: [], search: '' };
  expect(filterTaskBoardTasks(tasks, { ...filter, blocked: true }).map(task => task.id)).toEqual([1]);
  expect(filterTaskBoardTasks(tasks, { ...filter, blocked: false })).toHaveLength(3);
});

it.each([
  ['just after midnight', new Date(2026, 5, 10, 0, 30)],
  ['just before midnight', new Date(2026, 5, 10, 23, 30)],
])('filters due dates by the local day %s', (_moment, now) => {
  jest.useFakeTimers();
  jest.setSystemTime(now);
  const tasks = ['2026-06-09', '2026-06-10', '2026-06-11'].map((dueDate, index) => ({
    ...baseTask,
    id: index + 1,
    dueDate,
  })) as Task[];
  const filter = { priority: '', assignee: '', assignees: [], search: '' };
  const due = (value: 'overdue' | 'today') =>
    filterTaskBoardTasks(tasks, { ...filter, due: value }).map(task => task.id);
  const shown = { overdue: due('overdue'), today: due('today') };
  jest.useRealTimers();
  expect(shown).toEqual({ overdue: [1], today: [2] });
});
