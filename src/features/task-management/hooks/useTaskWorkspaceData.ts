import { useCallback, useEffect, useState } from 'react';
import {
  isPartialTaskSummary,
  useCurrentSprintTasksQuery,
  useProductSprintsQuery,
  useProductTaskPermissionsQuery,
} from '@/features/task-management';
import { TaskApiError } from '../api/apiResult';
import type { SprintItem } from '../api/taskData';
import type { Task } from '../types';
import { mergeTasksPreservingLiveFields } from '../utils/realtime/taskManagementStateUtils';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

const isAccessError = (error: unknown): error is TaskApiError =>
  error instanceof TaskApiError && [401, 403].includes(error.status);

type TaskWorkspaceDataOptions = {
  currentProductId: number | null;
  currentSprintOnly: boolean;
  embeddedMode: boolean;
  workspace: Pick<
    TaskWorkspaceState,
    'selectedTask' | 'setTasks' | 'clearTasks' | 'selectedTaskRef' | 'deletedTaskIdsRef' | 'deletedCommentIdsRef'
  >;
};

/** Loads the product's tasks, permissions and sprints and merges every snapshot into the live workspace. */
export function useTaskWorkspaceData({
  currentProductId,
  currentSprintOnly,
  embeddedMode,
  workspace: { selectedTask, setTasks, clearTasks, selectedTaskRef, deletedTaskIdsRef, deletedCommentIdsRef },
}: TaskWorkspaceDataOptions) {
  const {
    data: queriedTasks,
    isLoading: isTasksQueryLoading,
    error: tasksQueryError,
    refetch: refetchTasks,
  } = useCurrentSprintTasksQuery(currentProductId, currentSprintOnly);
  const { data: permissions } = useProductTaskPermissionsQuery(currentProductId);
  const { data: queriedSprints, refetch: refetchSprints } = useProductSprintsQuery(currentProductId);
  const [sprints, setSprints] = useState<SprintItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const mergeSnapshot = useCallback(
    (snapshot: unknown, current: Task[], openTask: Task | null) =>
      mergeTasksPreservingLiveFields(
        (snapshot as Task[]).filter(task => !deletedTaskIdsRef.current.has(task.id)),
        current,
        openTask,
        deletedCommentIdsRef.current,
      ),
    [deletedCommentIdsRef, deletedTaskIdsRef],
  );

  const loadTasks = useCallback(async () => {
    if (!currentProductId) {
      setTasks([]);
      setLoading(false);
      setError(null);
      return;
    }

    const result = await refetchTasks();
    if (isAccessError(result.error)) {
      clearTasks();
      setError(result.error.message);
      return;
    }
    if (result.data) {
      setTasks(current => mergeSnapshot(result.data, current, selectedTaskRef.current));
      setError(null);
    }
    if (result.error) {
      setError(result.error.message || 'Bir hata oluştu');
      console.error('Tasks fetch error:', result.error);
    }
  }, [clearTasks, currentProductId, mergeSnapshot, refetchTasks, selectedTaskRef, setTasks]);

  const loadSprints = useCallback(async () => {
    if (!currentProductId) {
      setSprints([]);
      return;
    }

    const result = await refetchSprints();
    if (result.data) setSprints(result.data);
    if (result.error) {
      console.error('Sprint fetch error:', result.error);
      setSprints([]);
    }
  }, [currentProductId, refetchSprints]);

  useEffect(() => {
    if (!currentProductId) {
      if (!embeddedMode) setTasks([]);
      setLoading(false);
      setError(null);
      return;
    }

    if (isAccessError(tasksQueryError)) {
      clearTasks();
      setLoading(false);
      setError(tasksQueryError.message);
      return;
    }
    if (queriedTasks) {
      setTasks(current => {
        const nextTasks = mergeSnapshot(queriedTasks, current, selectedTask);
        if (!embeddedMode || !selectedTask) return nextTasks;
        // A task opened over another page may be outside the loaded sprint; keep it next to the board's tasks.
        return nextTasks.some(task => task.id === selectedTask.id) ? nextTasks : [selectedTask, ...nextTasks];
      });
    }
    setLoading(isTasksQueryLoading);
    setError(tasksQueryError?.message ?? null);
  }, [
    clearTasks,
    currentProductId,
    embeddedMode,
    isTasksQueryLoading,
    mergeSnapshot,
    queriedTasks,
    selectedTask,
    setTasks,
    tasksQueryError,
  ]);

  useEffect(() => {
    if (!currentProductId) {
      setSprints([]);
      return;
    }

    if (queriedSprints) setSprints(queriedSprints);
  }, [currentProductId, queriedSprints]);

  return {
    loading,
    error,
    sprints,
    sprintsLoaded: Boolean(queriedSprints),
    /** True once the board shows the loaded sprint list, so "no active sprint" can be trusted. */
    sprintsSettled: !loading && Boolean(queriedSprints) && sprints === queriedSprints,
    canDeleteTasks: permissions?.canDeleteTasks ?? false,
    /** Only the first page of a large board is shown so far. */
    isPartialSnapshot: isPartialTaskSummary(queriedTasks),
    refetchTasks,
    loadTasks,
    loadSprints,
  };
}
