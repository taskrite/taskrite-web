import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { useTaskRealtimeSync } from '../useTaskRealtimeSync';
import { mergeRealtimeTaskIntoList } from '../../utils/realtime/taskManagementStateUtils';
import type { Task } from '../../types';
function makeTasks(count: number): Task[] {
  return Array.from(
    { length: count },
    (_, i) =>
      ({
        id: i + 1,
        productId: 3,
        title: 'new',
        updatedAt: '2026-10-23T12:00:00Z',
        comments: [],
        attachments: [],
      }) as unknown as Task,
  );
}
function hub() {
  const handlers = new Map<string, Set<(...args: any[]) => void>>();
  return {
    on: jest.fn((event: string, handler: (...args: any[]) => void) => {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event)!.add(handler);
    }),
    off: jest.fn((event: string, handler: (...args: any[]) => void) => {
      handlers.get(event)?.delete(handler);
    }),
    invoke: jest.fn(async () => {}),
    emit(event: string, payload: unknown) {
      handlers.get(event)?.forEach(handler => handler(payload));
    },
    count(event: string) {
      return handlers.get(event)?.size ?? 0;
    },
  };
}
function setup(count: number) {
  const connection = hub();
  const addNotification = jest.fn(),
    t = (key: string) => key,
    recovered = jest.fn();
  const selectedTaskRef = { current: null };
  const unused = jest.fn();
  const result = renderHook(
    ({ connected, product }) => {
      const [tasks, setTasks] = React.useState(makeTasks(count));
      const [selected, setSelected] = React.useState<Task | null>(tasks[0]);
      const [editing, setEditing] = React.useState<Task | null>(tasks[0]);
      useTaskRealtimeSync({
        connection,
        isConnected: connected,
        currentProductId: product,
        currentSprint: null,
        selectedTaskRef,
        setTasks,
        setSelectedTask: setSelected,
        setEditingTask: setEditing,
        setShowTaskDetail: unused,
        setSubtasks: unused,
        setCdnFiles: unused,
        setColumns: unused,
        addNotification,
        t,
        onRealtimeRecovered: recovered,
      });
      return { tasks, selected, editing };
    },
    { initialProps: { connected: true, product: 3 } },
  );
  return { ...result, connection, recovered };
}

test.each([20, 100, 500])('stale events preserve board/detail/edit state with %i tasks', count => {
  const original = makeTasks(count),
    stale = { ...original[0], title: 'old', updatedAt: '2026-10-23T11:00:00Z' };
  expect(mergeRealtimeTaskIntoList(original, stale)).toBe(original);
  const view = setup(count);
  const before = view.result.current;
  act(() => view.connection.emit('TaskUpdated', stale));
  expect(view.result.current.tasks).toBe(before.tasks);
  expect(view.result.current.selected).toBe(before.selected);
  expect(view.result.current.editing).toBe(before.editing);
  console.log(
    'WAVE2B_TASK_AFTER',
    JSON.stringify({
      tasks: count,
      stalePreservesList: true,
      boardTitle: view.result.current.tasks[0].title,
      editingTitle: view.result.current.editing?.title,
    }),
  );
});

test('newer updates reach all three states and preserve unrelated task references/order', () => {
  const view = setup(20),
    before = view.result.current;
  act(() =>
    view.connection.emit('TaskUpdated', { ...before.tasks[0], title: 'latest', updatedAt: '2026-10-23T13:00:00Z' }),
  );
  expect(view.result.current.tasks[0].title).toBe('latest');
  expect(view.result.current.selected?.title).toBe('latest');
  expect(view.result.current.editing?.title).toBe('latest');
  expect(view.result.current.tasks[1]).toBe(before.tasks[1]);
  expect(view.result.current.tasks.map(task => task.id)).toEqual(before.tasks.map(task => task.id));
});

test('replayed updates do not duplicate entities or resubscribe handlers', async () => {
  const view = setup(20),
    registrations = view.connection.on.mock.calls.length;
  const event = { ...view.result.current.tasks[0], title: 'latest', updatedAt: '2026-10-23T13:00:00Z' };
  act(() => {
    view.connection.emit('TaskUpdated', event);
    view.connection.emit('TaskUpdated', event);
  });
  expect(view.result.current.tasks).toHaveLength(20);
  expect(view.connection.count('TaskUpdated')).toBe(1);
  expect(view.connection.on).toHaveBeenCalledTimes(registrations);
  await waitFor(() => expect(view.recovered).toHaveBeenCalledTimes(1));
});

test('disconnect cleans listeners; reconnect refreshes once; unmount stops delivery', async () => {
  const view = setup(20);
  await waitFor(() => expect(view.recovered).toHaveBeenCalledTimes(1));
  view.rerender({ connected: false, product: 3 });
  expect(view.connection.count('TaskUpdated')).toBe(0);
  const before = view.result.current;
  act(() => view.connection.emit('TaskUpdated', { id: 1, title: 'disconnected' }));
  expect(view.result.current).toBe(before);
  view.rerender({ connected: true, product: 3 });
  expect(view.connection.count('TaskUpdated')).toBe(1);
  await waitFor(() => expect(view.recovered).toHaveBeenCalledTimes(2));
  view.unmount();
  expect(view.connection.count('TaskUpdated')).toBe(0);
});

test('two hook consumers have independent delivery and cleanup', () => {
  const first = setup(20),
    second = setup(20);
  first.unmount();
  expect(first.connection.count('TaskUpdated')).toBe(0);
  expect(second.connection.count('TaskUpdated')).toBe(1);
  act(() =>
    second.connection.emit('TaskUpdated', {
      ...second.result.current.tasks[0],
      title: 'second',
      updatedAt: '2026-10-23T13:00:00Z',
    }),
  );
  expect(second.result.current.editing?.title).toBe('second');
});
