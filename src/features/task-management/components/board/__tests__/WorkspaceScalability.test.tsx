import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TaskListView, TaskGanttView } from '@/features/task-management/pages/TaskManagement';
import { TaskBoardColumnBody } from '../TaskBoardColumnBody';
import { getDefaultTaskCardDisplaySettings } from '@/features/task-management/utils/board/boardDisplayPreferences';
import type { Task, ProductColumn } from '@/features/task-management/types';
jest.mock('react-router-dom', () => {
  const { TextEncoder, TextDecoder } = jest.requireActual('util');
  Object.assign(global, { TextEncoder, TextDecoder });
  return jest.requireActual('react-router');
});

export function workspaceFixture(count: number, columnCount: number) {
  const columns = Array.from({ length: columnCount }, (_, id) => ({
    id: id + 1,
    columnName: `column-${id}`,
    columnLabel: `Column ${id + 1}`,
    status: id % 5 === 0 ? 'done' : 'todo',
    columnOrder: id,
  })) as ProductColumn[];
  const tasks = Array.from({ length: count }, (_, id) => ({
    id: id + 1,
    title: `Task ${count - id}`,
    productColumnId: (id % columnCount) + 1,
    status: 'todo',
    priority: 'low',
    tags: '',
    description: 'Synthetic description',
    assignee: '',
    dueDate: `2026-11-${String((id % 28) + 1).padStart(2, '0')}`,
    createdAt: '2026-10-01',
    storyPoints: id % 8,
    comments: [],
    attachments: [],
  })) as Task[];
  return { tasks, columns };
}
test.each([
  [100, 5],
  [1000, 20],
  [5000, 50],
  [10000, 100],
])('SSR matrix %i tasks / %i columns: complete results and render cost', (count, columnCount) => {
  const { tasks, columns: source } = workspaceFixture(count, columnCount);
  let reads = 0,
    cards = 0;
  const columns = source.map(column => ({
    ...column,
    get id() {
      reads++;
      return column.id;
    },
  }));
  const props = {
    theme: 'light' as const,
    tasks,
    columns,
    isTurkish: false,
    formatDateSafe: (date: string) => date,
    onOpenTask: jest.fn(),
    getColumnStatusLabel: (status: string) => status,
  };
  const boardProps = {
    columns,
    cardDisplaySettings: getDefaultTaskCardDisplaySettings('compact'),
    density: 'compact' as const,
    isDragSource: false,
    isDraggingTask: false,
    theme: 'light',
    locale: 'en',
    todayIso: '2026-11-14',
    t: (key: string) => key,
    isColumnDone: () => false, // every card stays mounted: a done column would fold all but three
    resolveAssigneeOption: () => {
      cards++;
      return null;
    },
    getTaskAssigneeAvatarUrl: () => null,
    onDropTask: jest.fn(),
    onTaskMouseDown: jest.fn(),
    onTaskMouseUp: jest.fn(),
    onToggleTaskMenu: jest.fn(),
    onOpenTaskDetail: jest.fn(),
    onDeleteTask: jest.fn(),
  };
  const buckets = Array.from({ length: columnCount }, (_, index) =>
    tasks.filter(task => task.productColumnId === index + 1),
  );
  const { performance } = jest.requireActual('perf_hooks');
  for (const view of ['kanban', 'list', 'timeline']) {
    reads = 0;
    cards = 0;
    const start = performance.now();
    const element =
      view === 'kanban' ? (
        <>
          {columns.map((column, index) => (
            <TaskBoardColumnBody key={index} {...boardProps} column={column} tasks={buckets[index]} />
          ))}
        </>
      ) : view === 'list' ? (
        <TaskListView {...props} />
      ) : (
        <TaskGanttView {...props} />
      );
    const html = renderToStaticMarkup(element),
      milliseconds = performance.now() - start;
    expect(html).toContain(
      view === 'kanban' ? 'Task 1' : view === 'list' ? 'aria-label="Task list"' : 'task-timeline-legend',
    );
    const taskNodes =
      view === 'kanban'
        ? (html.match(/aria-label="TR-\d+ Task /g) ?? []).length
        : view === 'list'
          ? (html.match(/<td data-field="title"/g) ?? []).length
          : (html.match(/class="task-timeline-row"/g) ?? []).length;
    // The list renders one page (25 rows); the timeline previews ten rows of each open group (done groups start closed); the board renders every task.
    const timelineRows = buckets.reduce(
      (sum, bucket, index) => sum + (columns[index].status === 'done' ? 0 : Math.min(bucket.length, 10)),
      0,
    );
    expect(taskNodes).toBe(view === 'list' ? Math.min(count, 25) : view === 'timeline' ? timelineRows : count);
    console.info(
      JSON.stringify({
        benchmark: 'phase4-SSR',
        view,
        count,
        columnCount,
        milliseconds,
        columnReads: reads,
        taskCardRenders: cards,
        elementNodes: (html.match(/<[A-Za-z][^>]*>/g) ?? []).length,
        htmlBytes: Buffer.byteLength(html),
      }),
    );
  }
});
