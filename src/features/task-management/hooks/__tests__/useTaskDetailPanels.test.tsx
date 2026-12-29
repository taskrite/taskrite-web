import type { ReactNode } from 'react';
import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useTaskDetailPanels, taskPanelQueryKeys, type TaskDetailPanelsOptions } from '../useTaskDetailPanels';
import { getTaskGitCommits, getTaskHistory, getTaskSubTasks } from '../../api/taskApi';
import { authFetch } from '@/lib/api/apiClient';

jest.mock('../../api/taskApi', () => ({
  getTaskSubTasks: jest.fn(),
  getTaskHistory: jest.fn(),
  getTaskGitCommits: jest.fn(),
}));
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
jest.mock('@/lib/api/apiErrors', () => ({ ensureApiSuccess: jest.fn(async () => undefined) }));

const files = (ids: number[]) => ({ ok: true, json: async () => ids.map(id => ({ id, fileName: `f${id}` })) });

function setup(initial: Partial<TaskDetailPanelsOptions> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onError = jest.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const hook = renderHook((props: TaskDetailPanelsOptions) => useTaskDetailPanels(props), {
    wrapper,
    initialProps: { taskId: 1, productId: 10, branchName: null, commitsVisible: false, onError, ...initial },
  });
  return { ...hook, client, onError };
}

beforeEach(() => {
  jest
    .mocked(getTaskSubTasks)
    .mockReset()
    .mockResolvedValue([{ id: 5, title: 'Sub' } as never]);
  jest
    .mocked(getTaskHistory)
    .mockReset()
    .mockResolvedValue([{ id: 7 } as never]);
  jest.mocked(getTaskGitCommits).mockReset().mockResolvedValue([]);
  jest
    .mocked(authFetch)
    .mockReset()
    .mockResolvedValue(files([1]) as never);
});

test('history and documents load with the detail; subtasks only once their tab asks', async () => {
  const { result } = setup();
  await waitFor(() => expect(result.current.taskHistory).toHaveLength(1));
  await waitFor(() => expect(result.current.cdnFiles).toHaveLength(1));
  expect(getTaskSubTasks).not.toHaveBeenCalled();
  expect(result.current.subtasks).toEqual([]);

  await act(async () => {
    await result.current.fetchSubTasks(1);
  });
  await waitFor(() => expect(result.current.subtasks).toHaveLength(1));
  expect(getTaskSubTasks).toHaveBeenCalledWith(1);
});

test('a closed detail shows empty panels and fetches nothing', () => {
  const { result } = setup({ taskId: null });
  expect(result.current.taskHistory).toEqual([]);
  expect(result.current.cdnFiles).toEqual([]);
  expect(getTaskHistory).not.toHaveBeenCalled();
  expect(authFetch).not.toHaveBeenCalled();
});

test('commits load only with a branch and while visible', async () => {
  const { rerender, onError } = setup({ branchName: 'feature/x', commitsVisible: false });
  expect(getTaskGitCommits).not.toHaveBeenCalled();
  rerender({ taskId: 1, productId: 10, branchName: 'feature/x', commitsVisible: true, onError });
  await waitFor(() => expect(getTaskGitCommits).toHaveBeenCalledWith(1));
});

test("setters keep the useState contract by writing the open task's cache entry", async () => {
  const { result, client } = setup();
  await waitFor(() => expect(result.current.cdnFiles).toHaveLength(1));
  act(() => result.current.setCdnFiles(previous => [...previous, { id: 2, fileName: 'f2' } as never]));
  await waitFor(() => expect(result.current.cdnFiles.map(file => file.id)).toEqual([1, 2]));
  expect(client.getQueryData(taskPanelQueryKeys.cdnFiles(10, 1))).toHaveLength(2);
});

test("switching tasks shows each task's own cached panels", async () => {
  jest.mocked(getTaskHistory).mockImplementation(async (taskId: number) => [{ id: taskId * 100 } as never]);
  const { result, rerender, onError } = setup();
  await waitFor(() => expect(result.current.taskHistory[0]).toMatchObject({ id: 100 }));
  rerender({ taskId: 2, productId: 10, branchName: null, commitsVisible: false, onError });
  await waitFor(() => expect(result.current.taskHistory[0]).toMatchObject({ id: 200 }));
  rerender({ taskId: 1, productId: 10, branchName: null, commitsVisible: false, onError });
  expect(result.current.taskHistory[0]).toMatchObject({ id: 100 });
});

test('a failed panel reports once and renders empty', async () => {
  const failure = new Error('history down');
  jest.mocked(getTaskHistory).mockRejectedValue(failure);
  const { result, onError } = setup();
  await waitFor(() => expect(onError).toHaveBeenCalledWith('history', failure));
  expect(onError).toHaveBeenCalledTimes(1);
  expect(result.current.taskHistory).toEqual([]);
});
