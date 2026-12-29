import React from 'react';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { TaskListView, TaskGanttView } from '@/features/task-management/pages/TaskManagement';
import * as models from '@/features/task-management/utils/taskViewModels';
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});
const tasks = Array.from({ length: 1000 }, (_, i) => ({
  id: i + 1,
  title: 'Task ' + String(1000 - i).padStart(4, '0'),
  productColumnId: (i % 20) + 1,
  status: 'todo',
  priority: 'low',
  description: '',
  assignee: '',
  dueDate: '2026-11-14',
  createdAt: '2026-11-01',
  storyPoints: 0,
})) as any;
const columns = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  columnName: 'c' + i,
  columnLabel: 'Column ' + i,
  status: 'todo',
})) as any;
const props = {
  tasks,
  columns,
  theme: 'light' as const,
  isTurkish: false,
  formatDateSafe: (value: string) => value,
  getColumnStatusLabel: (value: string) => value,
  onOpenTask: jest.fn(),
};
test('list pages rows, keeps sorting focus, task selection and scroll surface across filter/realtime changes', () => {
  const profile = jest.fn();
  const start = performance.now();
  const view = render(
    <React.Profiler id="list" onRender={profile}>
      <TaskListView {...props} />
    </React.Profiler>,
  );
  const table = screen.getByRole('table');
  fireEvent.change(screen.getByRole('combobox', { name: 'Group by' }), { target: { value: 'none' } });
  // 1000 tasks render one page: a header row and 25 task rows.
  expect(within(table).getAllByRole('row')).toHaveLength(26);
  expect(screen.getByText('1–25 of 1000')).toBeInTheDocument();
  const header = within(within(table).getAllByRole('columnheader')[0]).getByRole('button');
  const scroller = table.parentElement!;
  scroller.scrollLeft = 120;
  scroller.scrollTop = 200;
  act(() => header.focus());
  fireEvent.click(header);
  expect(document.activeElement).toBe(header);
  expect(header.closest('th')).toHaveAttribute('aria-sort', 'descending');
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Task 1000');
  fireEvent.click(within(within(table).getAllByRole('row')[1]).getByRole('button', { name: 'Task 1000' }));
  expect(props.onOpenTask).toHaveBeenCalledWith(tasks[0]);
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(within(table).getAllByRole('row')[1]).toHaveTextContent('Task 0975');
  fireEvent.change(screen.getByRole('combobox', { name: 'Per page' }), { target: { value: '100' } });
  expect(within(table).getAllByRole('row')).toHaveLength(101);
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  const smaller = tasks
    .slice(0, 100)
    .map((task: any) => (task.id === 1 ? { ...task, title: 'Updated realtime' } : task));
  view.rerender(
    <React.Profiler id="list" onRender={profile}>
      <TaskListView {...props} tasks={smaller} />
    </React.Profiler>,
  );
  expect(within(table).getAllByRole('row')).toHaveLength(101);
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
  expect(scroller.scrollLeft).toBe(120);
  expect(scroller.scrollTop).toBe(200);
  expect(screen.getByText('1–100 of 100')).toBeInTheDocument();
  console.info(
    JSON.stringify({
      benchmark: 'phase4-jsdom-list',
      initialRows: 1000,
      renderAndInteractionsMs: performance.now() - start,
      initialRenderActualDuration: profile.mock.calls[0][2],
      commits: profile.mock.calls.length,
      pagedRows: 25,
    }),
  );
});
test('list groups by column: done groups start collapsed, long groups are shortened and pages repeat the cut group header', () => {
  const columns = [
    { id: 1, columnLabel: 'Todo', status: 'todo', columnOrder: 0, color: 'blue' },
    { id: 2, columnLabel: 'Done', status: 'done', columnOrder: 1, color: 'green' },
  ] as any;
  const rows = Array.from({ length: 30 }, (_, i) => ({
    id: i + 1,
    title: 'Row ' + String(i + 1).padStart(2, '0'),
    productColumnId: i < 28 ? 1 : 2,
    status: 'todo',
    priority: 'low',
    storyPoints: 1,
  })) as any;
  const view = render(<TaskListView {...props} tasks={rows} columns={columns} />);
  const toggles = () =>
    Array.from(view.container.querySelectorAll('.task-list-group-toggle')).map(button =>
      button.textContent?.replace(/\s+/g, ' ').trim(),
    );
  expect(toggles()).toEqual(['Todo28 tasks · 28 SP', 'Done2 tasks · 2 SP']);
  expect(screen.getByRole('button', { name: /^Done/ })).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('button', { name: 'Row 29' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: /^Row \d+$/ })).toHaveLength(10);
  fireEvent.click(screen.getByRole('button', { name: 'Show 18 more tasks' }));
  // 28 open rows: page one holds 25, page two repeats the Todo header, then the rest and the collapsed Done group.
  expect(screen.getAllByRole('button', { name: /^Row \d+$/ })).toHaveLength(25);
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  expect(toggles()).toEqual(['Todo28 tasks · 28 SP', 'Done2 tasks · 2 SP']);
  expect(screen.getAllByRole('button', { name: /^Row \d+$/ })).toHaveLength(3);
  expect(screen.getByRole('button', { name: 'Show fewer' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /^Done/ }));
  expect(screen.getByRole('button', { name: 'Row 29' })).toBeInTheDocument();
});
test('list column chooser keeps the task field required and restores optional fields', () => {
  render(<TaskListView {...props} tasks={tasks.slice(0, 4)} />);
  const trigger = screen.getByRole('button', { name: /Columns/ });
  fireEvent.click(trigger);
  expect(screen.getByRole('checkbox', { name: /Task Required/ })).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Column' }));
  fireEvent.click(screen.getByRole('checkbox', { name: 'Sprint' }));
  expect(screen.queryByRole('columnheader', { name: 'Column' })).not.toBeInTheDocument();
  expect(screen.queryByRole('columnheader', { name: 'Sprint' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));
  expect(screen.getByRole('columnheader', { name: 'Column' })).toBeInTheDocument();
  expect(screen.getByRole('columnheader', { name: 'Sprint' })).toBeInTheDocument();
  fireEvent.keyDown(screen.getByRole('checkbox', { name: 'Sprint' }), { key: 'Escape' });
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
});
test('timeline model is reused on theme update and date positions/task selection remain stable', () => {
  const spy = jest.spyOn(models, 'buildDeadlineTimeline'),
    open = jest.fn(),
    profile = jest.fn();
  try {
    const view = render(
      <React.Profiler id="timeline" onRender={profile}>
        <TaskGanttView {...props} tasks={tasks.slice(0, 100)} onOpenTask={open} />
      </React.Profiler>,
    );
    expect(spy).toHaveBeenCalledTimes(1);
    const rows = () => view.container.querySelectorAll<HTMLButtonElement>('button.task-timeline-row');
    const left = rows()[0].querySelector('.task-timeline-marker')?.getAttribute('style');
    const stableTasks = spy.mock.calls[0][0];
    view.rerender(
      <React.Profiler id="timeline" onRender={profile}>
        <TaskGanttView {...props} tasks={stableTasks} theme="dark" onOpenTask={open} />
      </React.Profiler>,
    );
    expect(spy).toHaveBeenCalledTimes(1);
    expect(rows()).toHaveLength(100);
    expect(screen.getAllByRole('button', { expanded: true })).toHaveLength(20);
    expect(rows()[0].querySelector('.task-timeline-marker')?.getAttribute('style')).toBe(left);
    fireEvent.click(rows()[0]);
    expect(open).toHaveBeenCalledWith(stableTasks[0]);
    console.info(
      JSON.stringify({
        benchmark: 'phase4-jsdom-timeline',
        rows: 100,
        modelBuilds: spy.mock.calls.length,
        commits: profile.mock.calls.length,
        elementNodes: view.container.querySelectorAll('*').length,
      }),
    );
  } finally {
    spy.mockRestore();
  }
});

test('list table edits column and priority inline and groups rows', () => {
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
      id: 2,
      productId: 1,
      columnName: 'done',
      columnLabel: 'Done',
      columnOrder: 1,
      icon: '',
      color: '',
      status: 'done',
      isDefault: true,
    },
  ];
  const tasks = [
    { id: 7, title: 'Ship', priority: 'low', productColumnId: 2 },
    { id: 8, title: 'Plan', priority: 'high', productColumnId: 1 },
    { id: 9, title: 'Fix', priority: 'high', productColumnId: 2 },
  ];
  const onChangeColumn = jest.fn();
  const onChangePriority = jest.fn();
  const view = render(
    <TaskListView
      theme="light"
      tasks={tasks as never}
      columns={columns as never}
      isTurkish={false}
      formatDateSafe={(d: string) => d}
      getColumnStatusLabel={(x: string) => x}
      onOpenTask={jest.fn()}
      onChangeColumn={onChangeColumn}
      onChangePriority={onChangePriority}
    />,
  );
  fireEvent.change(screen.getByRole('combobox', { name: 'Group by' }), { target: { value: 'none' } });
  fireEvent.change(screen.getByRole('combobox', { name: /Column · TR-8/ }), { target: { value: '2' } });
  expect(onChangeColumn).toHaveBeenCalledWith(expect.objectContaining({ id: 8 }), 2);
  fireEvent.change(screen.getByRole('combobox', { name: /Priority · TR-7/ }), { target: { value: 'medium' } });
  expect(onChangePriority).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }), 'medium');
  fireEvent.change(screen.getByRole('combobox', { name: 'Group by' }), { target: { value: 'priority' } });
  const groups = Array.from(view.container.querySelectorAll('.task-list-group-row th')).map(cell =>
    cell.textContent?.replace(/\s+/g, ' ').trim(),
  );
  expect(groups).toEqual(['High2 tasks · 0 SP', 'Low1 tasks · 0 SP']);
  expect(within(screen.getByRole('table')).getAllByRole('row').length).toBeGreaterThan(3);
});

describe('list Status column', () => {
  const base = {
    theme: 'light' as const,
    isTurkish: false,
    formatDateSafe: (d: string) => d,
    onOpenTask: jest.fn(),
  };
  const rows = [{ id: 1, title: 'One', priority: 'low', productColumnId: 1, status: 'todo' }];
  const statusLabel = (status: string) =>
    (({ todo: 'To Do', 'in-progress': 'In Progress', done: 'Done' }) as Record<string, string>)[status] ?? status;

  test('is hidden, and not offered in the chooser, when every column name already says its status', () => {
    const columns = [
      { id: 1, columnLabel: 'To Do', status: 'todo', columnOrder: 0 },
      { id: 2, columnLabel: 'done', status: 'done', columnOrder: 1 },
    ];
    render(
      <TaskListView
        {...base}
        tasks={rows as never}
        columns={columns as never}
        getColumnStatusLabel={statusLabel as never}
      />,
    );
    expect(screen.queryByRole('columnheader', { name: 'Status' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Columns/ }));
    expect(screen.queryByRole('checkbox', { name: 'Status' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Column' })).toBeInTheDocument();
  });

  test('is shown and can be toggled when a column name differs from its status', () => {
    const columns = [
      { id: 1, columnLabel: 'To Do', status: 'todo', columnOrder: 0 },
      { id: 2, columnLabel: 'Code review', status: 'in-progress', columnOrder: 1 },
    ];
    render(
      <TaskListView
        {...base}
        tasks={rows as never}
        columns={columns as never}
        getColumnStatusLabel={statusLabel as never}
      />,
    );
    expect(screen.getByRole('columnheader', { name: /Status/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Columns/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Status' }));
    expect(screen.queryByRole('columnheader', { name: /Status/ })).not.toBeInTheDocument();
  });

  test('is shown when the product has no columns yet', () => {
    render(<TaskListView {...base} tasks={rows as never} columns={[]} getColumnStatusLabel={statusLabel as never} />);
    expect(screen.getByRole('columnheader', { name: /Status/ })).toBeInTheDocument();
  });
});

test('timeline summarises delivery risk, folds done work and previews long groups', () => {
  const day = (offset: number) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  };
  const columns = [
    { id: 1, columnLabel: 'Todo', columnName: 'todo', status: 'todo', columnOrder: 0, color: 'blue' },
    { id: 2, columnLabel: 'Done', columnName: 'done', status: 'done', columnOrder: 1, color: 'green' },
  ] as any;
  const rows = [
    ...Array.from({ length: 12 }, (_, i) => ({
      id: i + 1,
      title: `Open ${i + 1}`,
      productColumnId: 1,
      status: 'todo',
      assignee: i % 2 ? 'Ada' : '',
      dueDate: day(i < 2 ? -2 : i < 4 ? 1 : 10),
    })),
    { id: 50, title: 'Shipped', productColumnId: 2, status: 'done', assignee: 'Ada', dueDate: day(-5) },
  ] as any;
  const sprint = {
    id: 9,
    productId: 1,
    name: 'Sprint 9',
    status: 'active',
    startDate: day(-3),
    endDate: day(5),
  } as any;
  render(<TaskGanttView {...props} columns={columns} tasks={rows} sprint={sprint} />);
  const summary = screen.getByRole('group', { name: 'Summary and view' });
  expect(summary).toHaveTextContent('Overdue · 2');
  expect(summary).toHaveTextContent('Within 2 days · 2');
  expect(summary).toHaveTextContent('By sprint end · 0');
  expect(screen.getByText(/^Sprint 9 · /)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Todo/, expanded: true })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Done/, expanded: false })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /Shipped/ })).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: / Open \d+ · / })).toHaveLength(10);
  fireEvent.click(screen.getByRole('button', { name: '2 more tasks' }));
  expect(screen.getAllByRole('button', { name: / Open \d+ · / })).toHaveLength(12);
  expect(screen.getByRole('button', { name: /Open 1 · Due .* days late · Overdue/ })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: /Done/ }));
  expect(screen.getByRole('button', { name: /Shipped · .* · Done/ })).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'assignee' } });
  expect(screen.getByRole('button', { name: /^Ada/, expanded: true })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Unassigned/, expanded: true })).toBeInTheDocument();
});
