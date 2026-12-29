import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TaskBoardColumnBody } from '../TaskBoardColumnBody';
import type { Task, ProductColumn } from '@/features/task-management/types';
import { getDefaultTaskCardDisplaySettings } from '@/features/task-management/utils/board/boardDisplayPreferences';

test('renders all 10000 tasks in 100 columns without changing card count or order', () => {
  let reads = 0;
  const columns = Array.from({ length: 100 }, (_, id) => ({
    get id() {
      reads++;
      return id;
    },
    columnName: `column-${id}`,
    columnLabel: `Column ${id}`,
    status: 'todo',
  })) as ProductColumn[];
  const tasks = Array.from({ length: 10000 }, (_, id) => ({
    id: id + 1,
    title: `Task ${id + 1}`,
    productColumnId: id % 100,
    priority: 'low',
    tags: '',
    description: '',
    assignee: '',
  })) as Task[];
  const byColumn = Array.from({ length: 100 }, (_, id) => tasks.filter(task => task.productColumnId === id));
  const props = {
    columns,
    density: 'compact' as const,
    cardDisplaySettings: getDefaultTaskCardDisplaySettings('compact'),
    isDragSource: false,
    isDraggingTask: false,
    theme: 'light',
    locale: 'en',
    todayIso: '2026-11-14',
    t: (key: string) => key,
    isColumnDone: (column?: ProductColumn | null) => column?.status === 'done',
    resolveAssigneeOption: () => null,
    getTaskAssigneeAvatarUrl: () => null,
    onDropTask: jest.fn(),
    onTaskMouseDown: jest.fn(),
    onTaskMouseUp: jest.fn(),
    onToggleTaskMenu: jest.fn(),
    onOpenTaskDetail: jest.fn(),
    onDeleteTask: jest.fn(),
  };
  const { performance } = jest.requireActual('perf_hooks');
  const start = performance.now();
  const html = renderToStaticMarkup(
    <>
      {columns.map((column, id) => (
        <TaskBoardColumnBody key={id} {...props} column={column} tasks={byColumn[id]} />
      ))}
    </>,
  );
  const milliseconds = performance.now() - start;
  expect((html.match(/aria-label="TR-\d+ Task /g) ?? []).length).toBe(10000);
  expect(html.indexOf('aria-label="TR-1 Task 1"')).toBeLessThan(html.indexOf('aria-label="TR-101 Task 101"'));
  expect(reads).toBeLessThanOrEqual(30000);
  console.info(
    JSON.stringify({
      benchmark: 'real-task-card-SSR-10000-100',
      milliseconds,
      columnIdReads: reads,
      markupBytes: Buffer.byteLength(html),
    }),
  );
});
