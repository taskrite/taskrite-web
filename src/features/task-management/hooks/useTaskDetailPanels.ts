import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import { getTaskGitCommits, getTaskHistory, getTaskSubTasks } from '../api/taskApi';
import { taskQueryKeys } from '../api/taskQueries';
import { mergeSubtasksUnique, normalizeTaskGitCommit } from '../utils/realtime/taskManagementStateUtils';
import type { CdnFile, SubTask, TaskGitCommit, TaskHistoryEntry } from '../types';

export const taskPanelQueryKeys = {
  subtasks: taskQueryKeys.subtasks,
  history: taskQueryKeys.history,
  commits: (taskId: number | null | undefined, branchName: string | null | undefined) =>
    [...taskQueryKeys.detail(taskId), 'commits', branchName ?? ''] as const,
  cdnFiles: (productId: number | null | undefined, taskId: number | null | undefined) =>
    [...taskQueryKeys.detail(taskId), 'cdn-files', productId ?? 'no-product'] as const,
};

export type TaskPanelKind = 'subtasks' | 'history' | 'commits' | 'cdnFiles';

export interface TaskDetailPanelsOptions {
  /** Task whose detail is open, or null when the detail is closed. */
  taskId: number | null;
  productId: number | null | undefined;
  branchName: string | null | undefined;
  /** Commits are fetched only where they are shown (the full page, or the commits tab of the modal). */
  commitsVisible: boolean;
  onError: (kind: TaskPanelKind, error: unknown) => void;
}

const EMPTY: never[] = [];

function useFailureReport(
  kind: TaskPanelKind,
  error: unknown,
  updatedAt: number,
  onErrorRef: { current: (kind: TaskPanelKind, error: unknown) => void },
) {
  const reported = useRef(0);
  useEffect(() => {
    if (!error || updatedAt === reported.current) return;
    reported.current = updatedAt;
    onErrorRef.current(kind, error);
  }, [error, kind, onErrorRef, updatedAt]);
}

async function fetchTaskCdnFiles(productId: number, taskId: number): Promise<CdnFile[]> {
  const response = await authFetch(API_URLS.cdnFiles(productId, 'tasks', taskId));
  await ensureApiSuccess(response, 'task.update');
  const data = await response.json();
  return Array.isArray(data) ? data : data ? [data] : [];
}

/**
 * Server state of the task detail panels (subtasks, history, documents, commits). Each panel is a query keyed
 * by task, so reopening a task shows its cached panels at once and mutations can invalidate them.
 * The returned setters keep the `useState` contract for optimistic and realtime updates: they write the
 * open task's cache entry.
 */
export function useTaskDetailPanels({
  taskId,
  productId,
  branchName,
  commitsVisible,
  onError,
}: TaskDetailPanelsOptions) {
  const queryClient = useQueryClient();
  // Subtasks load when their tab is opened, as before; the others load with the detail.
  const [subtasksRequestedFor, setSubtasksRequestedFor] = useState<number | null>(null);
  const open = taskId !== null;

  const subtasksQuery = useQuery<SubTask[], unknown>({
    queryKey: taskPanelQueryKeys.subtasks(taskId),
    queryFn: async () => mergeSubtasksUnique([], await getTaskSubTasks(taskId as number)),
    enabled: open && subtasksRequestedFor === taskId,
    retry: false,
  });
  const historyQuery = useQuery<TaskHistoryEntry[], unknown>({
    queryKey: taskPanelQueryKeys.history(taskId),
    queryFn: () => getTaskHistory(taskId as number),
    enabled: open,
    retry: false,
  });
  const cdnFilesQuery = useQuery<CdnFile[], unknown>({
    queryKey: taskPanelQueryKeys.cdnFiles(productId, taskId),
    queryFn: () => fetchTaskCdnFiles(productId as number, taskId as number),
    enabled: open && Boolean(productId),
    retry: false,
  });
  const commitsQuery = useQuery<TaskGitCommit[], unknown>({
    queryKey: taskPanelQueryKeys.commits(taskId, branchName),
    queryFn: async () => (await getTaskGitCommits(taskId as number)).map(normalizeTaskGitCommit),
    enabled: open && Boolean(branchName) && commitsVisible,
    retry: false,
  });

  // One notification per failed request, as the hand-written loaders did.
  const onErrorRef = useRef(onError);
  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);
  useFailureReport('subtasks', subtasksQuery.error, subtasksQuery.errorUpdatedAt, onErrorRef);
  useFailureReport('history', historyQuery.error, historyQuery.errorUpdatedAt, onErrorRef);
  useFailureReport('cdnFiles', cdnFilesQuery.error, cdnFilesQuery.errorUpdatedAt, onErrorRef);
  useFailureReport('commits', commitsQuery.error, commitsQuery.errorUpdatedAt, onErrorRef);

  const makeSetter = useCallback(
    <T>(key: QueryKey): Dispatch<SetStateAction<T[]>> =>
      update => {
        queryClient.setQueryData<T[]>(key, previous => {
          const current = Array.isArray(previous) ? previous : [];
          return typeof update === 'function' ? (update as (value: T[]) => T[])(current) : update;
        });
      },
    [queryClient],
  );

  const setSubtasks = useMemo(() => makeSetter<SubTask>(taskPanelQueryKeys.subtasks(taskId)), [makeSetter, taskId]);
  const setTaskHistory = useMemo(
    () => makeSetter<TaskHistoryEntry>(taskPanelQueryKeys.history(taskId)),
    [makeSetter, taskId],
  );
  const setCdnFiles = useMemo(
    () => makeSetter<CdnFile>(taskPanelQueryKeys.cdnFiles(productId, taskId)),
    [makeSetter, productId, taskId],
  );
  const setTaskCommits = useMemo(
    () => makeSetter<TaskGitCommit>(taskPanelQueryKeys.commits(taskId, branchName)),
    [makeSetter, taskId, branchName],
  );

  // Explicit reloads (a tab opened, a retry button): fetch the panel now.
  const fetchSubTasks = useCallback(
    async (id: number) => {
      if (subtasksRequestedFor !== id) {
        setSubtasksRequestedFor(id);
        return;
      }
      await queryClient.refetchQueries({ queryKey: taskPanelQueryKeys.subtasks(id), exact: true });
    },
    [queryClient, subtasksRequestedFor],
  );
  const fetchTaskHistory = useCallback(
    async (id: number) => {
      await queryClient.refetchQueries({ queryKey: taskPanelQueryKeys.history(id), exact: true });
    },
    [queryClient],
  );
  const fetchCdnFiles = useCallback(
    async (id: number) => {
      await queryClient.refetchQueries({ queryKey: taskPanelQueryKeys.cdnFiles(productId, id), exact: true });
    },
    [productId, queryClient],
  );
  const fetchTaskCommits = useCallback(
    async (id: number) => {
      await queryClient.refetchQueries({ queryKey: taskPanelQueryKeys.commits(id, branchName), exact: true });
    },
    [branchName, queryClient],
  );

  const panel = <T>(query: { data: T[] | undefined; isError: boolean }, enabled: boolean): T[] =>
    enabled && !query.isError && query.data ? query.data : (EMPTY as T[]);

  return {
    subtasks: panel(subtasksQuery, open),
    loadingSubtasks: subtasksQuery.isFetching,
    setSubtasks,
    fetchSubTasks,
    taskHistory: panel(historyQuery, open),
    loadingTaskHistory: historyQuery.isFetching,
    setTaskHistory,
    fetchTaskHistory,
    cdnFiles: panel(cdnFilesQuery, open),
    loadingCdnFiles: cdnFilesQuery.isFetching,
    setCdnFiles,
    fetchCdnFiles,
    taskCommits: panel(commitsQuery, open && Boolean(branchName)),
    loadingTaskCommits: commitsQuery.isFetching,
    setTaskCommits,
    fetchTaskCommits,
  };
}
