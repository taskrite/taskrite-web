import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { useTaskRealtimeSync } from '../useTaskRealtimeSync';
import type { Task } from '../../types';

test('an open task outside the active sprint receives its canonical revision without entering the board', () => {
  const callbacks = new Map<string, Function>();
  const connection = {
    invoke: jest.fn(async () => {}),
    on: jest.fn((key, fn) => callbacks.set(key, fn)),
    off: jest.fn(key => callbacks.delete(key)),
  };
  const old = {
    id: 4,
    productId: 2,
    title: 'Before reconnect',
    revision: '0x000000000000000A',
    sprintIds: [],
    comments: [],
    attachments: [],
  } as unknown as Task;
  const unused = jest.fn(),
    translate = (key: string) => key;
  const selectedTaskRef = { current: old as Task | null };
  const view = renderHook(() => {
    const [tasks, setTasks] = React.useState<Task[]>([]);
    const [selected, setSelected] = React.useState<Task | null>(old);
    const [editing, setEditing] = React.useState<Task | null>(old);
    useTaskRealtimeSync({
      connection,
      currentProductId: 2,
      currentSprint: { id: 9 } as any,
      taskRevisionRequired: true,
      selectedTaskRef,
      setTasks,
      setSelectedTask: setSelected,
      setEditingTask: setEditing,
      setShowTaskDetail: unused,
      setSubtasks: unused,
      setCdnFiles: unused,
      setColumns: unused,
      addNotification: unused,
      t: translate,
    });
    return { tasks, selected, editing };
  });
  act(() =>
    callbacks.get('TaskUpdated')!({ ...old, title: 'Canonical after recovery GET', revision: '0x000000000000000B' }),
  );
  expect(view.result.current.tasks).toHaveLength(0);
  expect(view.result.current.selected?.title).toBe('Canonical after recovery GET');
  expect(view.result.current.selected?.revision).toBe('0x000000000000000B');
  expect(view.result.current.editing?.revision).toBe('0x000000000000000B');
});
