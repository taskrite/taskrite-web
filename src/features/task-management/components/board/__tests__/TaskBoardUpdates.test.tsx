import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { TaskBoardColumnBody } from '../TaskBoardColumnBody';
import { getDefaultTaskCardDisplaySettings } from '@/features/task-management/utils/board/boardDisplayPreferences';

test('unchanged cards retain DOM and forward current selection/drag handlers after a parent update', () => {
  const tasks = Array.from({ length: 100 }, (_, id) => ({
    id: id + 1,
    title: `Task ${id + 1}`,
    productColumnId: 1,
    priority: 'low',
    tags: '',
    description: '',
    assignee: '',
  })) as any;
  const columns = [{ id: 1, columnName: 'todo', columnLabel: 'Todo', status: 'todo' }] as any;
  const resolve = jest.fn(() => null),
    profile = jest.fn(),
    oldOpen = jest.fn(),
    latestOpen = jest.fn(),
    latestMouse = jest.fn();
  const props = {
    tasks,
    columns,
    column: columns[0],
    cardDisplaySettings: getDefaultTaskCardDisplaySettings('compact'),
    density: 'compact' as const,
    isDragSource: false,
    isDraggingTask: false,
    theme: 'light',
    locale: 'en',
    todayIso: '2026-11-14',
    t: (key: string) => key,
    isColumnDone: () => false,
    resolveAssigneeOption: resolve,
    getTaskAssigneeAvatarUrl: () => null,
    onDropTask: jest.fn(),
    onTaskMouseDown: jest.fn(),
    onTaskMouseUp: jest.fn(),
    onToggleTaskMenu: jest.fn(),
    onOpenTaskDetail: oldOpen,
    onDeleteTask: jest.fn(),
  };
  const view = render(
    <React.Profiler id="column" onRender={profile}>
      <TaskBoardColumnBody {...props} />
    </React.Profiler>,
  );
  const card = screen.getByRole('button', { name: 'TR-1 Task 1' });
  expect(resolve).toHaveBeenCalledTimes(100);
  resolve.mockClear();
  view.rerender(
    <React.Profiler id="column" onRender={profile}>
      <TaskBoardColumnBody {...props} onOpenTaskDetail={latestOpen} onTaskMouseDown={latestMouse} />
    </React.Profiler>,
  );
  const updateRenders = resolve.mock.calls.length;
  expect(updateRenders).toBe(0);
  expect(screen.getByRole('button', { name: 'TR-1 Task 1' })).toBe(card);
  fireEvent.click(card, { detail: 0 });
  fireEvent.mouseDown(card, { button: 0 });
  expect(latestOpen).toHaveBeenCalledWith(tasks[0]);
  expect(oldOpen).not.toHaveBeenCalled();
  expect(latestMouse).toHaveBeenCalledWith(expect.anything(), tasks[0]);
  console.info(
    JSON.stringify({
      benchmark: 'real-task-card-parent-update-100',
      cardRenders: updateRenders,
      profilerActualDuration: profile.mock.calls[1][2],
      domNodes: view.container.querySelectorAll('*').length,
    }),
  );
  resolve.mockClear();
  view.rerender(
    <React.Profiler id="column" onRender={profile}>
      <TaskBoardColumnBody {...props} draggedTaskId={2} isDraggingTask />
    </React.Profiler>,
  );
  expect(resolve).toHaveBeenCalledTimes(1);
  resolve.mockClear();
  view.rerender(
    <React.Profiler id="column" onRender={profile}>
      <TaskBoardColumnBody {...props} draggedTaskId={3} isDraggingTask />
    </React.Profiler>,
  );
  expect(resolve).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('button', { name: 'TR-3 Task 3' }).closest('.enterprise-task-card')).toHaveAttribute(
    'data-dragging',
    'true',
  );
  expect(screen.getByRole('button', { name: 'TR-2 Task 2' }).closest('.enterprise-task-card')).not.toHaveAttribute(
    'data-dragging',
  );
  resolve.mockClear();
  const toggle = jest.fn();
  view.rerender(
    <React.Profiler id="column" onRender={profile}>
      <TaskBoardColumnBody {...props} draggedTaskId={3} isDraggingTask openTaskMenuId={2} onToggleTaskMenu={toggle} />
    </React.Profiler>,
  );
  expect(resolve).toHaveBeenCalledTimes(1);
  const menuTrigger = view.container
    .querySelector('[aria-label="TR-2 Task 2"]')!
    .closest('.enterprise-task-card')!
    .querySelector('button[aria-haspopup="menu"]')!;
  expect(menuTrigger).toHaveAttribute('aria-expanded', 'true');
  fireEvent.click(menuTrigger);
  expect(toggle).toHaveBeenCalledWith(2);
  view.rerender(
    <React.Profiler id="column" onRender={profile}>
      <TaskBoardColumnBody
        {...props}
        tasks={tasks.map((task: any) => (task.id === 1 ? { ...task, title: 'Edited title' } : task))}
        theme="dark"
        locale="tr"
      />
    </React.Profiler>,
  );
  expect(screen.getByRole('button', { name: 'TR-1 Edited title' }).closest('.enterprise-task-card')).toHaveClass(
    'dark:bg-slate-950/58',
  );
});

test('a done column shows its first three cards and folds the rest; filters show every card', () => {
  const tasks = Array.from({ length: 5 }, (_, id) => ({
    id: id + 1,
    title: `Done ${id + 1}`,
    productColumnId: 9,
    priority: 'low',
    tags: '',
    description: '',
    assignee: '',
  })) as any;
  const columns = [{ id: 9, columnName: 'done', columnLabel: 'Done', status: 'done' }] as any;
  const props = {
    tasks,
    columns,
    column: columns[0],
    cardDisplaySettings: getDefaultTaskCardDisplaySettings('compact'),
    density: 'compact' as const,
    isDragSource: false,
    isDraggingTask: false,
    theme: 'light',
    locale: 'en',
    todayIso: '2026-11-14',
    t: (key: string) => key,
    isColumnDone: () => true,
    resolveAssigneeOption: () => null,
    getTaskAssigneeAvatarUrl: () => null,
    onDropTask: jest.fn(),
    onTaskMouseDown: jest.fn(),
    onTaskMouseUp: jest.fn(),
    onToggleTaskMenu: jest.fn(),
    onOpenTaskDetail: jest.fn(),
    onDeleteTask: jest.fn(),
  };
  const view = render(<TaskBoardColumnBody {...props} />);
  expect(screen.getAllByRole('button', { name: /^TR-\d Done/ })).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Show 2 more tasks' }));
  expect(screen.getAllByRole('button', { name: /^TR-\d Done/ })).toHaveLength(5);
  expect(screen.getByRole('button', { name: 'Show fewer' })).toHaveAttribute('aria-expanded', 'true');
  view.rerender(<TaskBoardColumnBody {...props} isColumnDone={() => true} isFiltered />);
  expect(screen.queryByRole('button', { name: 'Show fewer' })).not.toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: /^TR-\d Done/ })).toHaveLength(5);
});
