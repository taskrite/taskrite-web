import React from 'react';
import { act, renderHook } from '@testing-library/react';
import type { Task } from '../../types';
import { useTaskFieldEdits } from '../useTaskFieldEdits';

const first = { id: 1, title: 'First', storyPoints: 1 } as Task;
const second = { id: 2, title: 'Second', storyPoints: 2 } as Task;

function setup() {
  let finish!: () => void;
  const pending = () =>
    new Promise<void>(resolve => {
      finish = resolve;
    });
  const addNotification = jest.fn();
  const { result } = renderHook(() => {
    const [tasks, setTasks] = React.useState([first, second]);
    const [selectedTask, setSelectedTask] = React.useState<Task | null>(first);
    const selectedTaskRef = React.useRef<Task | null>(first);
    const patchTask = (id: number, patch: Partial<Task>) =>
      setTasks(current => current.map(task => (task.id === id ? { ...task, ...patch } : task)));
    const edits = useTaskFieldEdits({
      currentProductId: 1,
      user: { userId: 7 },
      columns: [],
      sprints: [{ id: 9, name: 'Sprint 9', status: 'active' }],
      currentSprint: null,
      workspace: {
        selectedTask,
        selectedTaskRef,
        setTasks,
        setSelectedTask,
        patchTask,
        latestCopy: (task: Task) => task,
      },
      mutations: { expectedInlineRevision: () => 1, updateTask: pending, updateTaskSprints: pending },
      loadTasks: jest.fn(),
      feedback: { addNotification, reportError: jest.fn(), locale: 'en' },
    } as unknown as Parameters<typeof useTaskFieldEdits>[0]);
    const open = (task: Task) => {
      selectedTaskRef.current = task;
      setSelectedTask(task);
    };
    return { ...edits, tasks, selectedTask, selectedTaskRef, open };
  });
  return { result, addNotification, finish: () => finish() };
}

test('a sprint change that is saved late does not touch the task opened meanwhile', async () => {
  const { result, addNotification, finish } = setup();
  let saving!: Promise<void>;
  act(() => {
    saving = result.current.handleSaveSprints([9]);
  });
  act(() => result.current.open(second));
  await act(async () => {
    finish();
    await saving;
  });
  expect(result.current.selectedTask).toEqual(second);
  expect(result.current.selectedTaskRef.current).toEqual(second);
  expect(result.current.tasks[1]).toEqual(second);
  expect(result.current.tasks[0]).not.toEqual(first);
  expect(addNotification).toHaveBeenCalledWith('Task sprints updated', 'success');
});

test('story points that are saved late do not touch the task opened meanwhile', async () => {
  const { result, finish } = setup();
  let saving!: Promise<void>;
  act(() => {
    saving = result.current.handleSaveStoryPoints(8);
  });
  act(() => result.current.open(second));
  await act(async () => {
    finish();
    await saving;
  });
  expect(result.current.selectedTaskRef.current).toEqual(second);
  expect(result.current.tasks.map(task => task.storyPoints)).toEqual([8, 2]);
});
