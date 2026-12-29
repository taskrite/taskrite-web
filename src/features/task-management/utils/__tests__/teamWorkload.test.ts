import { buildTeamWorkloadInsights } from '../taskDisplay';
import type { ProductColumn, ProjectUserOption, Task } from '../../types';

const user = (userId: number, name: string): ProjectUserOption => ({
  userId,
  principalId: userId + 100,
  name,
  type: 'USER',
});
const column = (id: number, overrides: Partial<ProductColumn> = {}): ProductColumn => ({
  id,
  productId: 1,
  columnName: 'todo',
  columnLabel: 'Todo',
  status: 'todo',
  columnOrder: id,
  isDefault: false,
  icon: '',
  color: '',
  ...overrides,
});
const task = (id: number, overrides: Partial<Task> = {}): Task => ({
  id,
  productId: 1,
  title: `Task ${id}`,
  description: '',
  status: 'todo',
  priority: 'low',
  productColumnId: 1,
  assigneeId: 1,
  assignee: 'Ada',
  dueDate: '',
  createdAt: '2026-11-01',
  tags: '',
  comments: [],
  attachments: [],
  ...overrides,
});
const run = (
  users: ProjectUserOption[],
  tasks: Task[],
  extra: Partial<Parameters<typeof buildTeamWorkloadInsights>[0]> = {},
) =>
  buildTeamWorkloadInsights({
    users,
    tasks,
    columns: [column(1)],
    todayIso: '2026-11-15',
    dueSoonIso: '2026-11-18',
    ...extra,
  });

test('empty inputs preserve zero rows, metadata fallbacks and stable equal-key user order', () => {
  expect(run([], [])).toEqual([]);
  const users = [
    { ...user(2, 'Same'), avatarUrl: '/avatar/first', profileImageUrl: '/profile/first' },
    user(1, 'Same'),
  ];
  expect(run(users, [])).toEqual([
    {
      userId: 2,
      name: 'Same',
      avatarUrl: '/avatar/first',
      profileImageUrl: '/profile/first',
      openTasks: 0,
      storyPoints: 0,
      urgentTasks: 0,
      dueSoonTasks: 0,
      score: 0,
    },
    {
      userId: 1,
      name: 'Same',
      avatarUrl: null,
      profileImageUrl: null,
      openTasks: 0,
      storyPoints: 0,
      urgentTasks: 0,
      dueSoonTasks: 0,
      score: 0,
    },
  ]);
});

test('counts an id/name match once for one row but preserves the OR across different users', () => {
  const input = task(1, { assigneeId: 1, assignee: 'Grace', priority: 'high', storyPoints: 3, dueDate: '2026-11-16' });
  const result = run([user(1, 'Ada'), user(2, 'Grace')], [input]);
  expect(
    result.map(row => [row.name, row.openTasks, row.storyPoints, row.urgentTasks, row.dueSoonTasks, row.score]),
  ).toEqual([
    ['Ada', 1, 3, 1, 1, 24],
    ['Grace', 1, 3, 1, 1, 24],
  ]);
  expect(run([user(1, 'Ada')], [{ ...input, assignee: 'Ada' }])[0].openTasks).toBe(1);
});

test('duplicate user rows and names keep distinct results without losing legacy name matches', () => {
  const users = [user(1, 'Zed'), user(1, 'Ada'), user(2, 'Ada')];
  const result = run(users, [task(1, { assigneeId: 1, assignee: 'Ada' })]);
  expect(result.map(row => [row.userId, row.name, row.openTasks])).toEqual([
    [1, 'Ada', 1],
    [2, 'Ada', 1],
    [1, 'Zed', 1],
  ]);
});

test('keeps exact case/whitespace names, positive numeric id semantics and blank unassigned behavior', () => {
  const users = [
    user(0, ''),
    user(-1, 'Ada'),
    user(1.5, 'Fractional'),
    user(NaN, 'NaN user'),
    user(Infinity, 'Infinite'),
  ];
  const input = [
    task(1, { assigneeId: 0, assignee: '' }),
    task(2, { assigneeId: -1, assignee: 'different' }),
    task(3, { assigneeId: undefined, assignee: 'Ada' }),
    task(4, { assigneeId: 1.5, assignee: '' }),
    task(5, { assigneeId: NaN, assignee: '' }),
    task(6, { assigneeId: Infinity, assignee: '' }),
    task(7, { assigneeId: undefined, assignee: ' ada ' }),
  ];
  const byName = new Map(run(users, input).map(row => [row.name, row.openTasks]));
  expect([...byName.entries()].sort()).toEqual(
    [
      ['', 0],
      ['Ada', 1],
      ['Fractional', 1],
      ['Infinite', 1],
      ['NaN user', 0],
    ].sort(),
  );
  expect(
    run([user(1, 'Ada')], [task(1, { assigneeId: '1' as unknown as number, assignee: 'Different' })])[0].openTasks,
  ).toBe(0);
});

test('repeated task positions count separately and truthy currentTaskId excludes every matching id', () => {
  const shared = task(7, { storyPoints: 2 });
  expect(run([user(1, 'Ada')], [shared, shared])[0]).toMatchObject({ openTasks: 2, storyPoints: 4 });
  expect(run([user(1, 'Ada')], [shared, shared], { currentTaskId: 7 })[0].openTasks).toBe(0);
  expect(run([user(1, 'Ada')], [task(0)], { currentTaskId: 0 })[0].openTasks).toBe(1);
});

test('uses the first duplicate column, ignores NaN matches and leaves dangling columns open', () => {
  const columns = [
    column(1),
    column(1, { status: 'done' }),
    column(2, { status: 'done' }),
    column(NaN, { status: 'done' }),
  ];
  const input = [
    task(1),
    task(2, { productColumnId: 2 }),
    task(3, { productColumnId: NaN }),
    task(4, { productColumnId: 999 }),
  ];
  expect(run([user(1, 'Ada')], input, { columns })[0].openTasks).toBe(3);
  expect(run([user(1, 'Ada')], [task(1)], { columns: [column(1, { status: 'done' })] })[0].openTasks).toBe(0);
  // A green column whose saved workflow status is "todo" still holds open work.
  expect(run([user(1, 'Ada')], [task(1)], { columns: [column(1, { color: 'emerald' })] })[0].openTasks).toBe(1);
});

test('keeps inclusive date-only bounds, invalid/empty dates and explicit offsets unchanged', () => {
  const input = [
    '2026-11-14',
    '2026-11-15',
    '2026-11-18',
    '2026-11-18T23:30:00-10:00',
    '2026-11-19',
    'not-a-date',
    '',
  ].map((dueDate, index) => task(index + 1, { dueDate }));
  expect(run([user(1, 'Ada')], input)[0]).toMatchObject({ openTasks: 7, dueSoonTasks: 3, score: 79 });
});

test('preserves Number conversion and task-order floating point accumulation', () => {
  const input = [task(1, { storyPoints: 1e16 }), task(2, { storyPoints: 1 }), task(3, { storyPoints: -1e16 })];
  expect(run([user(1, 'Ada')], input)[0].storyPoints).toBe(0);
  expect(
    run(
      [user(1, 'Ada')],
      [
        task(1, { storyPoints: '2.5' as unknown as number }),
        task(2, { storyPoints: NaN }),
        task(3, { storyPoints: null }),
      ],
    )[0].storyPoints,
  ).toBe(2.5);
  expect(
    run([user(1, 'Ada')], [task(1, { storyPoints: Infinity }), task(2, { storyPoints: -Infinity })])[0].score,
  ).toBeNaN();
});

test('retains the existing score weights and name tie-break after workload totals', () => {
  const input = [
    task(1, { assigneeId: 1, assignee: 'Zed', priority: 'high', storyPoints: 3, dueDate: '2026-11-15' }),
    task(2, { assigneeId: 2, assignee: 'Ada', storyPoints: 3 }),
  ];
  expect(run([user(1, 'Zed'), user(2, 'Ada')], input).map(row => [row.name, row.score])).toEqual([
    ['Ada', 16],
    ['Zed', 24],
  ]);
});

test('custom completion policies retain invocation order and stateful task changes', () => {
  const input = [task(1)];
  const calls: Array<number | null> = [];
  const result = run([user(1, 'Ada'), user(2, 'Grace')], input, {
    isColumnDone: col => {
      calls.push(col?.id ?? null);
      input[0].assigneeId = 2;
      input[0].assignee = 'Grace';
      return false;
    },
  });
  expect(calls).toEqual([1, 1]);
  expect(result.map(row => row.openTasks)).toEqual([1, 1]);
  const error = new Error('policy failure');
  expect(() =>
    run([user(1, 'Ada')], [task(1)], {
      isColumnDone: () => {
        throw error;
      },
    }),
  ).toThrow(error);
});

test('does not mutate frozen DTOs or introduce assignee-type filtering', () => {
  const users = [Object.freeze(user(1, 'Ada'))],
    input = [Object.freeze(task(1, { assigneeType: 'TEAM' }))],
    columns = [Object.freeze(column(1))];
  Object.freeze(users);
  Object.freeze(input);
  Object.freeze(columns);
  expect(run(users, input, { columns })[0].openTasks).toBe(1);
  expect(input[0].assigneeType).toBe('TEAM');
});

test.each([5000, 10000])('conserves visible open workloads for %i realistic task summaries', count => {
  const users = Array.from({ length: 20 }, (_, index) => user(index + 1, `Member ${index}`));
  const input = Array.from({ length: count }, (_, index) =>
    task(index + 1, {
      assigneeId: (index % 20) + 1,
      assignee: users[index % 20].name,
      productColumnId: index % 5 === 0 ? 2 : 1,
      storyPoints: 1,
    }),
  );
  const result = run(users, input, { columns: [column(1), column(2, { status: 'done' })] });
  expect(result.reduce((sum, row) => sum + row.openTasks, 0)).toBe((count * 4) / 5);
  expect(result.reduce((sum, row) => sum + row.storyPoints, 0)).toBe((count * 4) / 5);
});
