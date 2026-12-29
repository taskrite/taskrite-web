import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { TaskBoardColumnBody } from '../TaskBoardColumnBody';
import { getDefaultTaskCardDisplaySettings } from '@/features/task-management/utils/board/boardDisplayPreferences';
import type { Task, ProductColumn } from '@/features/task-management/types';

const observers: MockObserver[] = [];
class MockObserver {
  node!: Element;
  disconnected = false;
  constructor(
    public callback: IntersectionObserverCallback,
    public options?: IntersectionObserverInit,
  ) {
    observers.push(this);
  }
  observe(node: Element) {
    this.node = node;
  }
  unobserve(_node: Element) {}
  disconnect() {
    this.disconnected = true;
  }
  emit(visible: boolean) {
    this.callback([{ isIntersecting: visible, target: this.node }] as IntersectionObserverEntry[], this as any);
  }
}
const original = globalThis.IntersectionObserver;
beforeEach(() => {
  observers.length = 0;
  globalThis.IntersectionObserver = MockObserver as any;
});
afterEach(() => {
  globalThis.IntersectionObserver = original;
});
function fixture(count: number, columnCount: number, rich = false) {
  const columns = Array.from({ length: columnCount }, (_, i) => ({
    id: i + 1,
    columnName: rich ? 'column-' + i : 'c' + i,
    columnLabel: 'Column ' + (i + 1),
    status: rich && i % 5 === 0 ? 'done' : 'todo',
    columnOrder: i,
  })) as ProductColumn[];
  const tasks = Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    title: 'Task ' + (rich ? count - i : i + 1),
    productColumnId: (i % columnCount) + 1,
    status: 'todo',
    priority: 'low',
    tags: '',
    description: rich ? 'Synthetic description' : '',
    assignee: '',
    dueDate: rich ? '2026-11-' + String((i % 28) + 1).padStart(2, '0') : '',
    createdAt: '2026-10-01',
    storyPoints: i % 8,
    comments: [],
    attachments: [],
  })) as Task[];
  const resolve = jest.fn(() => null),
    drop = jest.fn(),
    open = jest.fn(),
    mouseDown = jest.fn();
  const props = {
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
    resolveAssigneeOption: resolve,
    getTaskAssigneeAvatarUrl: () => null,
    onDropTask: drop,
    onTaskMouseDown: mouseDown,
    onTaskMouseUp: jest.fn(),
    onToggleTaskMenu: jest.fn(),
    onOpenTaskDetail: open,
    onDeleteTask: jest.fn(),
  };
  return { tasks, columns, props, resolve, drop, open, mouseDown };
}
test.each([
  [10, 2],
  [100, 5],
  [1000, 20],
  [5000, 50],
  [10000, 100],
])(
  'simulated viewport: %i tasks / %i columns bounds mounted cards, retains every drop surface',
  (count, columnCount) => {
    const f = fixture(count, columnCount, true),
      profile = jest.fn();
    const groups = f.columns.map((column, index) => ({
      column,
      tasks: f.tasks.filter(task => task.productColumnId === index + 1),
    }));
    globalThis.IntersectionObserver = undefined as any;
    const full = renderToStaticMarkup(
      <>
        {groups.map((group, index) => (
          <TaskBoardColumnBody key={index} {...f.props} {...group} />
        ))}
      </>,
    );
    const referenceElementNodes = (full.match(/<[A-Za-z][^>]*>/g) ?? []).length;
    expect(f.resolve).toHaveBeenCalledTimes(count);
    f.resolve.mockClear();
    globalThis.IntersectionObserver = MockObserver as any;
    const started = performance.now();
    const view = render(
      <React.Profiler id="viewport" onRender={profile}>
        {groups.map((group, index) => (
          <TaskBoardColumnBody key={index} {...f.props} {...group} />
        ))}
      </React.Profiler>,
    );
    const expected = count <= 100 ? count : 4 * (count / columnCount);
    expect(f.resolve).toHaveBeenCalledTimes(expected);
    expect(view.container.querySelectorAll('[aria-label^="TR-"]').length).toBe(expected);
    expect(f.tasks).toHaveLength(count);
    expect(view.container.children).toHaveLength(columnCount);
    const elementNodes = view.container.querySelectorAll('*').length;
    if (count <= 100) expect(elementNodes).toBe(referenceElementNodes);
    else expect(elementNodes).toBeLessThan(referenceElementNodes / 2);
    console.info(
      JSON.stringify({
        benchmark: 'phase4-jsdom-viewport',
        count,
        columnCount,
        cards: expected,
        referenceCards: count,
        referenceElementNodes,
        elementNodes,
        renderAndCommitMs: performance.now() - started,
        profilerActualDuration: profile.mock.calls[0][2],
        observerSubscriptions: observers.length,
      }),
    );
    view.unmount();
    expect(observers.every(observer => observer.disconnected)).toBe(true);
  },
);
test('source/menu/focus are pinned, offscreen drop targets work, vertical position and selection return', () => {
  const f = fixture(300, 6),
    group = { column: f.columns[5], tasks: f.tasks.filter(task => task.productColumnId === 6) };
  const view = render(<TaskBoardColumnBody {...f.props} {...group} />);
  const surface = screen.getByRole('group', { name: 'Column 6: 50 tasks' });
  expect(screen.queryByRole('button', { name: 'TR-6 Task 6' })).not.toBeInTheDocument();
  fireEvent.mouseUp(surface);
  expect(f.drop).toHaveBeenCalledWith(6);
  act(() => observers[0].emit(true));
  const card = screen.getByRole('button', { name: 'TR-6 Task 6' });
  fireEvent.click(card, { detail: 0 });
  expect(f.open).toHaveBeenCalledWith(group.tasks[0]);
  fireEvent.mouseDown(card, { button: 0 });
  expect(f.mouseDown).toHaveBeenCalledWith(expect.anything(), group.tasks[0]);
  surface.scrollTop = 180;
  fireEvent.scroll(surface);
  view.rerender(<TaskBoardColumnBody {...f.props} {...group} isDragSource isDraggingTask draggedTaskId={6} />);
  act(() => observers[0].emit(false));
  expect(screen.getByRole('button', { name: 'TR-6 Task 6' })).toBe(card);
  view.rerender(<TaskBoardColumnBody {...f.props} {...group} openTaskMenuId={6} />);
  expect(view.container.querySelector('[aria-label="TR-6 Task 6"]')).toBe(card);
  view.rerender(<TaskBoardColumnBody {...f.props} {...group} />);
  expect(view.container.querySelector('[aria-label="TR-6 Task 6"]')).toBe(card);
  fireEvent.blur(surface, { relatedTarget: document.body });
  expect(view.container.querySelector('[aria-label="TR-6 Task 6"]')).toBeNull();
  act(() => {
    surface.focus();
  });
  expect(screen.getByRole('button', { name: 'TR-6 Task 6' })).toBeInTheDocument();
  expect(surface.scrollTop).toBe(180);
  act(() => observers[0].emit(false));
  expect(screen.getByRole('button', { name: 'TR-6 Task 6' })).toBeInTheDocument();
  fireEvent.blur(surface, { relatedTarget: document.body });
  expect(view.container.querySelector('[aria-label="TR-6 Task 6"]')).toBeNull();
  view.unmount();
  act(() => observers[0].emit(true));
});
test('unsupported observer retains full, keyboard-accessible content', () => {
  globalThis.IntersectionObserver = undefined as any;
  const f = fixture(300, 6);
  render(<TaskBoardColumnBody {...f.props} column={f.columns[5]} tasks={f.tasks} />);
  expect(screen.getByRole('button', { name: 'TR-300 Task 300' })).toBeInTheDocument();
  expect(observers).toHaveLength(0);
});
test('overscan uses the actual horizontal scroll root, not an intermediate clipped viewport', () => {
  const f = fixture(300, 6);
  const view = render(
    <div data-task-board-scroll>
      <TaskBoardColumnBody {...f.props} column={f.columns[5]} tasks={f.tasks} />
    </div>,
  );
  expect(observers[0].options?.root).toBe(view.container.firstChild);
  expect(observers[0].options?.rootMargin).toBe('0px 600px');
});
