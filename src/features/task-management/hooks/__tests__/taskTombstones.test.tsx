import React from 'react';
import { act, renderHook } from '@testing-library/react';
import { useTaskRealtimeSync } from '../useTaskRealtimeSync';
import type { Task } from '../../types';

test('a committed tombstone closes detail and rejects late update/create resurrection', () => {
  const handlers = new Map<string, Function>();
  const connection = {
    invoke: jest.fn(async () => {}),
    on: jest.fn((name, fn) => handlers.set(name, fn)),
    off: jest.fn(name => handlers.delete(name)),
  };
  const original = {
    id: 1,
    productId: 3,
    title: 'Before delete',
    revision: '0x000000000000000A',
    comments: [],
    attachments: [],
  } as unknown as Task;
  const selectedTaskRef = { current: original as Task | null };
  const unused = jest.fn(),
    t = (key: string) => key;
  const view = renderHook(() => {
    const [tasks, setTasks] = React.useState([original]);
    const [selected, setSelected] = React.useState<Task | null>(original);
    const [open, setOpen] = React.useState(true);
    useTaskRealtimeSync({
      connection,
      isConnected: true,
      taskRevisionRequired: true,
      currentProductId: 3,
      currentSprint: null,
      selectedTaskRef,
      setTasks,
      setSelectedTask: setSelected,
      setShowTaskDetail: setOpen,
      setEditingTask: unused,
      setSubtasks: unused,
      setCdnFiles: unused,
      setColumns: unused,
      addNotification: unused,
      t,
    });
    return { tasks, selected, open };
  });
  act(() => handlers.get('TaskDeleted')!({ id: 1, productId: 3, revision: '0x000000000000000B' }));
  expect(view.result.current.tasks).toHaveLength(0);
  expect(view.result.current.selected).toBeNull();
  expect(view.result.current.open).toBe(false);
  act(() => {
    handlers.get('TaskUpdated')!({ ...original, title: 'Late old update' });
    handlers.get('TaskCreated')!({ ...original, title: 'Late old create' });
  });
  expect(view.result.current.tasks).toHaveLength(0);
});
