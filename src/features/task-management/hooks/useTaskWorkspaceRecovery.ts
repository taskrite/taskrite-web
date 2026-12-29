import { useCallback, type Dispatch, type MutableRefObject, type SetStateAction } from 'react';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { getTaskDetail } from '../api/taskApi';
import { TaskApiError } from '../api/apiResult';
import { mergeRealtimeTaskUpdate } from '../utils/realtime/taskManagementStateUtils';
import type { Task } from '../types';
import { toWorkspaceTask } from './lib/workspaceTask';

type TaskWorkspaceRecoveryOptions = {
  currentProductId: number | null | undefined;
  userId: number | null | undefined;
  selectedTaskRef: MutableRefObject<Task | null>;
  deletedTaskIdsRef: MutableRefObject<Set<number>>;
  deletedTaskScopeRef: MutableRefObject<string>;
  loadTasks: () => Promise<unknown>;
  loadSprints: () => Promise<unknown>;
  setTasks: Dispatch<SetStateAction<Task[]>>;
  setSelectedTask: Dispatch<SetStateAction<Task | null>>;
  setEditingTask: Dispatch<SetStateAction<Task | null>>;
  setShowTaskDetail: Dispatch<SetStateAction<boolean>>;
};

/**
 * Re-synchronises the board after a realtime reconnect: reloads tasks and sprints and re-hydrates the open task
 * detail from the server. Shared by the route, modal and embedded detail entries so they recover identically.
 */
export function useTaskWorkspaceRecovery({
  currentProductId,
  userId,
  selectedTaskRef,
  deletedTaskIdsRef,
  deletedTaskScopeRef,
  loadTasks,
  loadSprints,
  setTasks,
  setSelectedTask,
  setEditingTask,
  setShowTaskDetail,
}: TaskWorkspaceRecoveryOptions) {
  return useCallback(async () => {
    const epoch = getSessionScopeVersion();
    const opened = selectedTaskRef.current;
    const recoverDetail = async () => {
      // A directly opened task may no longer belong to the active sprint list.
      if (!opened?.revision) return;
      let detail;
      try {
        detail = await getTaskDetail(opened.id);
      } catch (error) {
        if (
          error instanceof TaskApiError &&
          error.status === 404 &&
          epoch === getSessionScopeVersion() &&
          deletedTaskScopeRef.current === `${userId}:${currentProductId}` &&
          selectedTaskRef.current?.id === opened.id
        ) {
          deletedTaskIdsRef.current.add(opened.id);
          setTasks(current => current.filter(task => task.id !== opened.id));
          setSelectedTask(null);
          setEditingTask(null);
          setShowTaskDetail(false);
        }
        throw error;
      }
      if (
        epoch !== getSessionScopeVersion() ||
        selectedTaskRef.current?.id !== opened.id ||
        deletedTaskIdsRef.current.has(opened.id) ||
        Number(detail.productId) !== Number(currentProductId)
      )
        return;
      const canonical = toWorkspaceTask(detail);
      setSelectedTask(current => (current?.id === opened.id ? mergeRealtimeTaskUpdate(current, canonical) : current));
      setEditingTask(current => (current?.id === opened.id ? mergeRealtimeTaskUpdate(current, canonical) : current));
    };
    await Promise.all([loadTasks(), loadSprints(), recoverDetail()]);
  }, [
    currentProductId,
    userId,
    loadTasks,
    loadSprints,
    selectedTaskRef,
    deletedTaskIdsRef,
    deletedTaskScopeRef,
    setTasks,
    setSelectedTask,
    setEditingTask,
    setShowTaskDetail,
  ]);
}
