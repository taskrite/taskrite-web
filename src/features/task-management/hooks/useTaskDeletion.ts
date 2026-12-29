import { useEffect, useState } from 'react';
import type { User } from '@/context/AuthContext';
import { TaskApiError } from '../api/apiResult';
import { deleteTask } from '../api/taskApi';
import type { Task } from '../types';
import { deleteEmbeddedTask } from '../utils/detail/embeddedTaskDelete';
import { isScopeExpired } from './lib/taskScope';
import { useDeferredCommit } from './useDeferredCommit';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

/** How long a deleted task can be restored with "Undo" before the delete request is sent. */
const TASK_DELETE_UNDO_MS = 5000;

type TaskDeletionOptions = {
  scope: string;
  currentProductId: number | null;
  user: User | null;
  embeddedMode: boolean;
  onEmbeddedClose: (() => void) | undefined;
  t: (key: string) => string;
  workspace: Pick<
    TaskWorkspaceState,
    | 'tasks'
    | 'setTasks'
    | 'setSelectedTask'
    | 'setEditingTask'
    | 'setShowTaskDetail'
    | 'selectedTaskRef'
    | 'deletedTaskIdsRef'
  >;
  captureScope: TaskMutations['captureScope'];
  refetchTasks: () => Promise<unknown>;
  recoverTaskWorkspace: () => Promise<void>;
  feedback: TaskFeedback;
};

/** Deletes a task after confirmation: hidden at once, sent when the undo window has passed. */
export function useTaskDeletion({
  scope,
  currentProductId,
  user,
  embeddedMode,
  onEmbeddedClose,
  t,
  workspace: {
    tasks,
    setTasks,
    setSelectedTask,
    setEditingTask,
    setShowTaskDetail,
    selectedTaskRef,
    deletedTaskIdsRef,
  },
  captureScope,
  refetchTasks,
  recoverTaskWorkspace,
  feedback: { addNotification, reportError },
}: TaskDeletionOptions) {
  const [pendingTaskDelete, setPendingTaskDelete] = useState<{ id: number; title: string } | null>(null);
  const deferredDelete = useDeferredCommit(TASK_DELETE_UNDO_MS);
  // Switching user or project sends any delete that is still inside its undo window.
  const flushDeferredDeletes = deferredDelete.flushAll;
  useEffect(() => () => flushDeferredDeletes(), [scope, flushDeferredDeletes]);

  const hideTask = (id: number) => {
    deletedTaskIdsRef.current.add(id);
    setTasks(current => current.filter(task => task.id !== id));
    setSelectedTask(current => (current?.id === id ? null : current));
    if (selectedTaskRef.current?.id === id) {
      setShowTaskDetail(false);
      setEditingTask(null);
    }
  };

  const putBack = (id: number, snapshot: Task | undefined, originalIndex: number) => {
    deletedTaskIdsRef.current.delete(id);
    if (!snapshot) {
      void refetchTasks();
      return;
    }
    setTasks(current => {
      if (current.some(task => task.id === id)) return current;
      const next = [...current];
      next.splice(originalIndex < 0 ? next.length : Math.min(originalIndex, next.length), 0, snapshot);
      return next;
    });
  };

  const handleDeleteTask = async (id: number) => {
    if (!currentProductId || !user?.userId) {
      addNotification(t('ui.taskManagement.missingUserOrProduct'), 'warning');
      return;
    }

    setPendingTaskDelete(null);
    const { isCurrent } = captureScope();
    const snapshot = selectedTaskRef.current?.id === id ? selectedTaskRef.current : tasks.find(task => task.id === id);
    const revision = snapshot?.revision;

    if (embeddedMode) {
      await deleteEmbeddedTask({
        id,
        revision,
        deletedIds: deletedTaskIdsRef.current,
        request: deleteTask,
        isScopeExpired,
        onDeleted: () => addNotification(t('common.taskDeleted'), 'success'),
        onFailed: reportError,
        onClose: onEmbeddedClose,
      });
      return;
    }

    const originalIndex = tasks.findIndex(task => task.id === id);
    const restore = () => putBack(id, snapshot, originalIndex);
    hideTask(id);

    const key = `task:${id}`;
    deferredDelete.schedule(key, async () => {
      try {
        await deleteTask(id, revision);
      } catch (error) {
        if (!isCurrent()) return;
        restore();
        if (isScopeExpired(error)) return;
        console.error('Task delete error:', error);
        reportError(error);
        if (error instanceof TaskApiError && error.status === 409) void recoverTaskWorkspace().catch(() => {});
      }
    });

    const undo = () => {
      if (!deferredDelete.cancel(key)) {
        addNotification(t('taskManagement.undoTooLate'), 'info');
        return;
      }
      if (isCurrent()) restore();
    };
    addNotification(
      t('common.taskDeleted'),
      'success',
      TASK_DELETE_UNDO_MS,
      undefined,
      t('taskManagement.undoDelete'),
      undo,
    );
  };

  return { pendingTaskDelete, setPendingTaskDelete, handleDeleteTask };
}
