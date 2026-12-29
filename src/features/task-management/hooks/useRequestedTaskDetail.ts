import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { translate, translateFor } from '@/i18n';
import type { Locale } from '@/i18n/index';
import { TaskApiError } from '../api/apiResult';
import { getTaskDetail } from '../api/taskApi';
import type { TaskItem } from '../api/taskData';
import type { Task } from '../types';
import { parseTaskIdParam } from '../utils/taskDisplay';
import { isScopeExpired } from './lib/taskScope';
import { toWorkspaceTask } from './lib/workspaceTask';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

/** Rejects a loaded task that belongs to another product or carries no id. */
function requireProductTask(detail: TaskItem, currentProductId: number | null, locale: Locale): Task {
  if (currentProductId && Number(detail.productId) !== Number(currentProductId))
    throw new TaskApiError(403, 'Task scope changed');
  if (!detail.id) throw new Error(translate(locale, 'ui.taskManagement.taskPayloadMissingId'));
  return toWorkspaceTask(detail);
}

type RequestedTaskDetailOptions = {
  currentProductId: number | null;
  embeddedMode: boolean;
  embeddedTaskId: number | null;
  workspace: Pick<
    TaskWorkspaceState,
    | 'tasks'
    | 'setTasks'
    | 'setSelectedTask'
    | 'setShowTaskDetail'
    | 'selectedTaskRef'
    | 'openedDetailTaskIdRef'
    | 'deletedTaskIdsRef'
  >;
  fetchSubTasks: (taskId: number) => Promise<void>;
  feedback: Pick<TaskFeedback, 'locale' | 'reportError'>;
};

/** Opens the task named by the embedding page or by `?taskId=`, from the board or, when it is not there, the server. */
export function useRequestedTaskDetail({
  currentProductId,
  embeddedMode,
  embeddedTaskId,
  workspace: {
    tasks,
    setTasks,
    setSelectedTask,
    setShowTaskDetail,
    selectedTaskRef,
    openedDetailTaskIdRef,
    deletedTaskIdsRef,
  },
  fetchSubTasks,
  feedback: { locale, reportError },
}: RequestedTaskDetailOptions) {
  const { search } = useLocation();
  const [loading, setLoading] = useState(Boolean(embeddedMode && embeddedTaskId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const requestedTaskId = embeddedMode ? embeddedTaskId : parseTaskIdParam(new URLSearchParams(search).get('taskId'));
    if (!requestedTaskId || Number.isNaN(requestedTaskId)) return;

    if (deletedTaskIdsRef.current.has(requestedTaskId)) {
      setLoading(false);
      setError(translateFor(locale.startsWith('tr'), 'ui.taskManagement.taskDeleted'));
      setSelectedTask(null);
      setShowTaskDetail(false);
      return;
    }

    const openOnce = (task: Task) => {
      if (openedDetailTaskIdRef.current === task.id) return;
      openedDetailTaskIdRef.current = task.id;
      setSelectedTask(task);
      setShowTaskDetail(true);
      void fetchSubTasks(task.id);
    };

    const taskOnBoard = tasks.find(task => task.id === requestedTaskId);
    if (taskOnBoard) {
      setLoading(false);
      setError(null);
      openOnce(taskOnBoard);
      return;
    }

    if (openedDetailTaskIdRef.current === requestedTaskId && selectedTaskRef.current?.id === requestedTaskId) return;

    const openFromServer = async () => {
      try {
        setLoading(true);
        setError(null);
        const detail = await getTaskDetail(requestedTaskId);
        if (cancelled || deletedTaskIdsRef.current.has(requestedTaskId)) return;
        const task = requireProductTask(detail, currentProductId, locale);
        setTasks(current => (current.some(item => item.id === task.id) ? current : [task, ...current]));
        openOnce(task);
      } catch (failure: unknown) {
        if (isScopeExpired(failure)) return;
        console.error('Task detail fetch error:', failure);
        if (cancelled) return;
        const message = failure instanceof Error && failure.message;
        setError(message || translate(locale, 'ui.taskManagement.taskDetailCouldNot2'));
        if (!embeddedMode) reportError(failure);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void openFromServer();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetchSubTasks changes with the open task and must not restart the request
  }, [
    currentProductId,
    deletedTaskIdsRef,
    embeddedMode,
    embeddedTaskId,
    locale,
    openedDetailTaskIdRef,
    reportError,
    search,
    selectedTaskRef,
    setSelectedTask,
    setShowTaskDetail,
    setTasks,
    tasks,
  ]);

  return { loading, error };
}
