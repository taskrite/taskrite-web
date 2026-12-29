import { act, renderHook } from '@testing-library/react';
import { QueryClient } from '@tanstack/react-query';
import { createTaskComment } from '../../api/taskApi';
import type { Task } from '../../types';
import { useTaskComments } from '../useTaskComments';
import { useTaskSubtasks } from '../useTaskSubtasks';

jest.mock('../../api/taskApi', () => ({ createTaskComment: jest.fn(), createTaskSubTask: jest.fn() }));

const queryClient = new QueryClient();
const reportError = jest.fn();

/** Both text fields of the open task, on one task object. */
const useDrafts = ({ task }: { task: Task }) => {
  const workspace = {
    selectedTask: task,
    setTasks: jest.fn(),
    setSelectedTask: jest.fn(),
    deletedCommentIdsRef: { current: new Set<number>() },
  };
  const comments = useTaskComments({
    user: { userId: 7, username: 'ada', role: 'user' },
    projectUsers: [],
    workspace,
    queryClient,
    feedback: { locale: 'en', reportError },
  });
  const subtasks = useTaskSubtasks({ workspace, setSubtasks: jest.fn(), queryClient, reportError });
  return { comments, subtasks };
};

const task = (id: number, title = 'Task') => ({ id, title, comments: [] }) as unknown as Task;

function typeDrafts() {
  const hook = renderHook(useDrafts, { initialProps: { task: task(1) } });
  act(() => {
    hook.result.current.comments.setCommentText('For task 1');
    hook.result.current.subtasks.setNewSubTaskTitle('Step of task 1');
  });
  return hook;
}

test('an unsent comment and subtask title do not move to the next task', () => {
  const { result, rerender } = typeDrafts();
  rerender({ task: task(2) });
  expect(result.current.comments.commentText).toBe('');
  expect(result.current.subtasks.newSubTaskTitle).toBe('');
});

test('an update of the same task keeps what was typed', () => {
  const { result, rerender } = typeDrafts();
  rerender({ task: task(1, 'Renamed') });
  expect(result.current.comments.commentText).toBe('For task 1');
  expect(result.current.subtasks.newSubTaskTitle).toBe('Step of task 1');
});

test('a comment sent for one task does not clear the draft typed on the next one', async () => {
  let finish: (saved: unknown) => void = () => undefined;
  (createTaskComment as jest.Mock).mockReturnValue(new Promise(resolve => (finish = resolve)));
  const { result, rerender } = typeDrafts();
  act(() => void result.current.comments.handleAddComment());
  rerender({ task: task(2) });
  act(() => result.current.comments.setCommentText('For task 2'));
  await act(async () => finish({ id: 9 }));
  expect(result.current.comments.commentText).toBe('For task 2');
});
