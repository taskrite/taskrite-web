import { useEffect } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { translateFor } from '@/i18n';
import { taskQueryKeys } from '../api/taskQueries';
import type { Task } from '../types';
import { mergeRealtimeTaskUpdate, mergeTaskCommentsNewestFirst } from '../utils/realtime/taskManagementStateUtils';
import type { TaskFeedback } from './useTaskFeedback';
import { useTaskSummaryDetail } from './useTaskSummaryDetail';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

/** Fields of the board's copy that the open detail has to follow. */
const SYNCED_FIELDS = [
  'branchName',
  'productColumnId',
  'title',
  'priority',
  'assignee',
  'assigneePrincipalId',
  'dueDate',
  'storyPoints',
  'sprintId',
  'revision',
  'status',
] as const satisfies ReadonlyArray<keyof Task>;

const listComments = (task: Task) => (Array.isArray(task.comments) ? task.comments : []);

const hasNewComments = (shown: Task['comments'], next: Task['comments']) =>
  shown.length !== next.length || (shown[0]?.id ?? null) !== (next[0]?.id ?? null);

type OpenTaskSyncOptions = {
  scope: string;
  currentProductId: number | null;
  currentSprintOnly: boolean;
  workspace: TaskWorkspaceState;
  queryClient: QueryClient;
  feedback: Pick<TaskFeedback, 'locale' | 'addNotification'>;
};

/** Completes the open task when only its board summary is known and keeps it in step with the board's copy. */
export function useOpenTaskSync({
  scope,
  currentProductId,
  currentSprintOnly,
  workspace: {
    tasks,
    setTasks,
    selectedTask,
    setSelectedTask,
    showTaskDetail,
    setShowTaskDetail,
    setEditingTask,
    selectedTaskRef,
    deletedTaskIdsRef,
    deletedCommentIdsRef,
  },
  queryClient,
  feedback: { locale, addNotification },
}: OpenTaskSyncOptions) {
  const { error, retry } = useTaskSummaryDetail({
    open: showTaskDetail,
    task: selectedTask,
    productId: currentProductId,
    scopeKey: scope,
    locale,
    isDeleted: id => deletedTaskIdsRef.current.has(id),
    onResolved: canonical =>
      setSelectedTask(current =>
        current?.id === canonical.id ? mergeRealtimeTaskUpdate(current, canonical) : current,
      ),
    onUnavailable: (failure, id) => {
      setSelectedTask(null);
      setShowTaskDetail(false);
      if ([404, 410].includes(failure.status)) deletedTaskIdsRef.current.add(id);
      if ([401, 403].includes(failure.status)) {
        const queryKey = taskQueryKeys.tasks(currentProductId, currentSprintOnly);
        setTasks([]);
        setEditingTask(null);
        void queryClient.cancelQueries({ queryKey });
        queryClient.setQueryData(queryKey, []);
      } else setTasks(current => current.filter(task => task.id !== id));
      addNotification(translateFor(locale.startsWith('tr'), 'ui.taskManagement.taskNoLongerAvailable'), 'error');
    },
  });

  useEffect(() => {
    if (!selectedTask) return;
    const updated = tasks.find(task => task.id === selectedTask.id);
    if (!updated) return;

    const shownComments = listComments(selectedTask);
    const nextComments = mergeTaskCommentsNewestFirst(
      listComments(updated),
      shownComments,
      deletedCommentIdsRef.current,
    );
    const isInStep =
      !hasNewComments(shownComments, nextComments) &&
      SYNCED_FIELDS.every(field => selectedTask[field] === updated[field]);
    if (isInStep) return;

    setSelectedTask(current => {
      if (!current) return current;
      const merged = mergeRealtimeTaskUpdate(current, updated, deletedCommentIdsRef.current);
      if (merged === current) return current;
      return {
        ...merged,
        comments: nextComments,
        summaryOnly: updated.summaryOnly && current.revision !== updated.revision ? true : merged.summaryOnly,
      };
    });
  }, [deletedCommentIdsRef, selectedTask, setSelectedTask, tasks]);

  // Hub handlers read the open task from this ref to avoid stale closures.
  useEffect(() => {
    selectedTaskRef.current = selectedTask;
  }, [selectedTaskRef, selectedTask]);

  return { summaryDetailError: error, retrySummaryDetail: retry };
}
