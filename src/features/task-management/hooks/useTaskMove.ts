import { useRef } from 'react';
import type { User } from '@/context/AuthContext';
import { getTaskDetail } from '../api/taskApi';
import type { ProductColumn, Task } from '../types';
import { createTaskMoveQueue } from '../utils/board/taskMoveQueue';
import { buildTaskUpdatePayload, rollbackOptimisticTaskMove } from '../utils/realtime/taskManagementStateUtils';
import { confirmTaskMove } from './lib/confirmTaskMove';
import { isScopeExpired } from './lib/taskScope';
import { toWorkspaceTask } from './lib/workspaceTask';
import type { AppDialog } from './lib/workspaceTypes';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskMoveOptions = {
  currentProductId: number | null;
  user: User | null;
  columns: ProductColumn[];
  getColumnTasks: (columnId: number) => Array<{ id: number }>;
  workspace: Pick<
    TaskWorkspaceState,
    | 'selectedTask'
    | 'editingTask'
    | 'setTasks'
    | 'setSelectedTask'
    | 'setEditingTask'
    | 'setFormData'
    | 'selectedTaskRef'
  >;
  mutations: Pick<TaskMutations, 'captureScope' | 'updateTask' | 'updateTaskColumn'>;
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

type OptimisticMove = {
  /** The server's copy the move starts from. */
  task: Task;
  columnId: number;
  branchName: string | null;
};

/** What each local copy looked like before the optimistic move replaced it. */
type RollbackBases = { board: Task; selected: Task; editing: Task };

/**
 * Moves a task to another column: moves of one task run one after the other, each from the server's latest copy, shown
 * optimistically and rolled back when the server refuses. Rejects after the failure was reported.
 */
export function useTaskMove({
  currentProductId,
  user,
  columns,
  getColumnTasks,
  workspace: { selectedTask, editingTask, setTasks, setSelectedTask, setEditingTask, setFormData, selectedTaskRef },
  mutations: { captureScope, updateTask, updateTaskColumn },
  appDialog,
  feedback: { locale, reportError },
}: TaskMoveOptions) {
  const moveQueueRef = useRef(createTaskMoveQueue());
  const isShownInForm = (taskId: number) => selectedTask?.id === taskId || editingTask?.id === taskId;

  const showMove = ({ task, columnId, branchName }: OptimisticMove): RollbackBases => {
    // REST and hub UpdatedAt are not a shared revision. Compare each rollback with
    // the state this local optimistic operation actually replaced.
    const bases: RollbackBases = { board: task, selected: task, editing: task };
    const moved = { productColumnId: columnId, branchName };
    setTasks(current =>
      current.map(item => {
        if (item.id !== task.id) return item;
        bases.board = { ...task, updatedAt: item.updatedAt };
        return { ...item, ...moved };
      }),
    );
    setSelectedTask(current => {
      if (current?.id !== task.id) return current;
      bases.selected = { ...task, updatedAt: current.updatedAt };
      return { ...current, ...moved };
    });
    setEditingTask(current => {
      if (current?.id !== task.id) return current;
      bases.editing = { ...task, updatedAt: current.updatedAt };
      return { ...current, ...moved };
    });
    setFormData(current =>
      isShownInForm(task.id) ? { ...current, productColumnId: columnId, branchName: branchName ?? '' } : current,
    );
    return bases;
  };

  const rollBackMove = ({ task, columnId, branchName }: OptimisticMove, bases: RollbackBases) => {
    const rollBack = (current: Task, base: Task) => rollbackOptimisticTaskMove(current, base, columnId, branchName);
    setTasks(current => current.map(item => (item.id === task.id ? rollBack(item, bases.board) : item)));
    setSelectedTask(current => (current?.id === task.id ? rollBack(current, bases.selected) : current));
    setEditingTask(current => (current?.id === task.id ? rollBack(current, bases.editing) : current));
    setFormData(current => {
      if (!isShownInForm(task.id)) return current;
      const live = selectedTaskRef.current;
      // A newer change replaced the optimistic one in the detail, so the form no longer shows this move.
      if (live?.id === task.id && rollBack(live, bases.selected) === live) return current;
      if (current.productColumnId !== columnId || (current.branchName || null) !== branchName) return current;
      return { ...current, productColumnId: task.productColumnId, branchName: task.branchName ?? '' };
    });
  };

  const saveMove = ({ task, columnId, branchName }: OptimisticMove, productId: number) =>
    branchName === (task.branchName ?? null)
      ? // A column intent must not resend another tab's title/description snapshot.
        updateTaskColumn(task.id, { productColumnId: columnId, expectedRevision: task.revision })
      : updateTask(task.id, buildTaskUpdatePayload(task, productId, { productColumnId: columnId, branchName }));

  /** `branchNameOverride` also links that branch; without it the task keeps its own. */
  return async function executeTaskMove(
    { id: taskId }: Task,
    targetColumnId: number,
    branchNameOverride?: string | null,
  ): Promise<void> {
    if (!currentProductId || !user) return;
    const { key: scopeKey, isCurrent } = captureScope();
    return moveQueueRef.current.run(`${scopeKey}:${taskId}`, async () => {
      if (!isCurrent()) return;
      // A preceding failed move must never become the next move's rollback baseline.
      let task: Task;
      try {
        task = toWorkspaceTask(await getTaskDetail(taskId));
      } catch (error) {
        if (isCurrent()) reportError(error);
        throw error;
      }
      if (!isCurrent()) return;
      const confirmed = await confirmTaskMove({
        task,
        targetColumnId,
        columns,
        getColumnTasks,
        locale,
        confirm: appDialog.confirm,
        isCurrent,
      });
      if (!confirmed || !columns.some(column => column.id === targetColumnId)) return;

      const branchName = branchNameOverride !== undefined ? branchNameOverride : (task.branchName ?? null);
      const move: OptimisticMove = { task, columnId: targetColumnId, branchName };
      const rollbackBases = showMove(move);
      try {
        await saveMove(move, currentProductId);
      } catch (error) {
        if (isScopeExpired(error)) return;
        if (!isCurrent()) throw error;
        console.error('Task status update error:', error);
        rollBackMove(move, rollbackBases);
        reportError(error);
        throw error;
      }
    });
  };
}
