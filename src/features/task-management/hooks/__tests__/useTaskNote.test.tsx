import { act, renderHook } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { getTaskNote, saveTaskNote } from '../../api/taskApi';
import type { Task, TaskNote } from '../../types';
import { useTaskNote } from '../useTaskNote';

jest.mock('../../api/taskApi', () => ({ getTaskNote: jest.fn(), saveTaskNote: jest.fn() }));

const loadNote = getTaskNote as jest.MockedFunction<typeof getTaskNote>;
const saveNote = saveTaskNote as jest.MockedFunction<typeof saveTaskNote>;
const feedback = {
  addNotification: jest.fn(),
  reportError: jest.fn(),
  notifyModalSuccess: jest.fn(),
  locale: 'en',
} as unknown as Parameters<typeof useTaskNote>[0]['feedback'];
const queryClient = new QueryClient();

/** An answer that arrives when the test says so. */
function pendingNote() {
  let answer: (note: string) => void = () => undefined;
  const promise = new Promise<TaskNote>(resolve => {
    answer = note => resolve({ note } as TaskNote);
  });
  return { promise, answer: (note: string) => act(async () => answer(note)) };
}

const openTask = (id: number) =>
  renderHook(
    ({ taskId }) => useTaskNote({ selectedTask: { id: taskId } as Task, showTaskDetail: true, queryClient, feedback }),
    { initialProps: { taskId: id } },
  );

test('a note that loads late is not shown on the task opened meanwhile', async () => {
  const [noteA, noteB] = [pendingNote(), pendingNote()];
  loadNote.mockImplementation(taskId => (taskId === 1 ? noteA.promise : noteB.promise));
  const { result, rerender } = openTask(1);
  rerender({ taskId: 2 });

  await noteB.answer('Note of B');
  await noteA.answer('Note of A');

  expect(result.current.taskNote).toBe('Note of B');
  expect(result.current.isTaskNoteDirty).toBe(false);
});

test('a save that ends late leaves the note of the next task alone', async () => {
  loadNote.mockImplementation(async taskId => ({ note: `Note of ${taskId}` }) as TaskNote);
  const save = pendingNote();
  saveNote.mockReturnValue(save.promise);
  const { result, rerender } = openTask(1);
  await act(async () => {});
  act(() => result.current.setTaskNote('Changed A'));
  act(() => void result.current.handleSaveTaskNote());
  rerender({ taskId: 2 });
  await act(async () => {});

  await save.answer('Changed A');

  expect(saveNote).toHaveBeenCalledWith(1, { note: 'Changed A' });
  expect(result.current.taskNote).toBe('Note of 2');
  expect(result.current.savingTaskNote).toBe(false);
});

test('the note of the previous task disappears while the next one loads', async () => {
  loadNote.mockImplementation(async () => ({ note: 'Note of A' }) as TaskNote);
  const { result, rerender } = openTask(1);
  await act(async () => {});
  loadNote.mockReturnValue(pendingNote().promise);
  rerender({ taskId: 2 });
  expect(result.current.taskNote).toBe('');
});

test('text typed while the note loads or is saved stays', async () => {
  const [load, save] = [pendingNote(), pendingNote()];
  loadNote.mockReturnValue(load.promise);
  saveNote.mockReturnValue(save.promise);
  const { result } = openTask(1);
  act(() => result.current.setTaskNote('Typed early'));
  await load.answer('From the server');
  expect(result.current.taskNote).toBe('Typed early');
  expect(result.current.savedTaskNote).toBe('From the server');

  act(() => void result.current.handleSaveTaskNote());
  act(() => result.current.setTaskNote('Typed early and more'));
  await save.answer('Typed early');
  expect(result.current.taskNote).toBe('Typed early and more');
  expect(result.current.isTaskNoteDirty).toBe(true);
});
