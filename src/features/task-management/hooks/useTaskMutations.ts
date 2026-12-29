import { useCallback, useEffect, useMemo, useRef } from 'react';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import {
  updateTask,
  updateTaskAssignee,
  updateTaskColumn,
  updateTaskSprints,
  type TaskMutationReceipt,
} from '../api/taskApi';
import type { Task } from '../types';
import { mergeRealtimeTaskIntoList, mergeRealtimeTaskUpdate } from '../utils/realtime/taskManagementStateUtils';
import { scopeExpiredError } from './lib/taskScope';
import { toWorkspaceTask } from './lib/workspaceTask';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

const DRAFT_FIELD_TAGS = ['INPUT', 'TEXTAREA', 'SELECT'];

type TaskMutationsOptions = {
  /** Names the signed-in user and product; results that arrive after it changed are dropped. */
  scope: string;
  currentProductId: number | null;
  workspace: Pick<TaskWorkspaceState, 'setTasks' | 'setSelectedTask' | 'selectedTaskRef' | 'deletedTaskIdsRef'>;
};

export type TaskMutations = ReturnType<typeof useTaskMutations>;

/**
 * Task write requests whose receipt (the canonical task and its revision) is merged into the workspace. They reject
 * with a scope-expired error when the user, session or product changed while the request was in flight.
 */
export function useTaskMutations({
  scope,
  currentProductId,
  workspace: { setTasks, setSelectedTask, selectedTaskRef, deletedTaskIdsRef },
}: TaskMutationsOptions) {
  const scopeRef = useRef('');
  scopeRef.current = scope;
  /** Remembers the scope of an async action; `isCurrent` turns false when the user, session or product changes. */
  const captureScope = useCallback(() => {
    const epoch = getSessionScopeVersion();
    const capturedScope = scopeRef.current;
    return {
      key: `${epoch}:${capturedScope}`,
      isCurrent: () => epoch === getSessionScopeVersion() && capturedScope === scopeRef.current,
    };
  }, []);

  // The revision the user started editing from. A save must be compared with that one, not with a newer revision a
  // hub event brought in while they were typing, or it would silently overwrite the other person's change.
  const draftRevisionRef = useRef<{ taskId: number; revision?: string } | null>(null);
  useEffect(() => {
    const captureDraftRevision = (event: FocusEvent) => {
      if (!DRAFT_FIELD_TAGS.includes((event.target as HTMLElement).tagName)) return;
      const task = selectedTaskRef.current;
      if (task?.revision && draftRevisionRef.current?.taskId !== task.id)
        draftRevisionRef.current = { taskId: task.id, revision: task.revision };
    };
    document.addEventListener('focusin', captureDraftRevision, true);
    return () => document.removeEventListener('focusin', captureDraftRevision, true);
  }, [selectedTaskRef]);
  const expectedInlineRevision = useCallback(
    (task: Task) => (draftRevisionRef.current?.taskId === task.id ? draftRevisionRef.current.revision : task.revision),
    [],
  );

  const applyMutation = useCallback(
    async (send: () => Promise<TaskMutationReceipt | undefined>) => {
      const { isCurrent } = captureScope();
      let receipt: TaskMutationReceipt | undefined;
      try {
        receipt = await send();
      } catch (error) {
        throw isCurrent() ? error : scopeExpiredError();
      }
      if (!isCurrent()) throw scopeExpiredError();
      if (!receipt) return undefined;

      const task = toWorkspaceTask(receipt.task);
      if (task.productId !== Number(currentProductId) || deletedTaskIdsRef.current.has(task.id)) return receipt;
      setTasks(current => mergeRealtimeTaskIntoList(current, task));
      setSelectedTask(current => {
        if (!current || current.id !== task.id) return current;
        const next = mergeRealtimeTaskUpdate(current, task);
        selectedTaskRef.current = next;
        return next;
      });
      draftRevisionRef.current = null;
      return receipt;
    },
    [captureScope, currentProductId, deletedTaskIdsRef, selectedTaskRef, setSelectedTask, setTasks],
  );

  return useMemo(
    () => ({
      captureScope,
      expectedInlineRevision,
      applyMutation,
      updateTask: (...args: Parameters<typeof updateTask>) => applyMutation(() => updateTask(...args)),
      updateTaskColumn: (...args: Parameters<typeof updateTaskColumn>) =>
        applyMutation(() => updateTaskColumn(...args)),
      updateTaskAssignee: (...args: Parameters<typeof updateTaskAssignee>) =>
        applyMutation(() => updateTaskAssignee(...args)),
      updateTaskSprints: (...args: Parameters<typeof updateTaskSprints>) =>
        applyMutation(() => updateTaskSprints(...args)),
    }),
    [applyMutation, captureScope, expectedInlineRevision],
  );
}
