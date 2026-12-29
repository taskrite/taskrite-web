import { useCallback, useRef } from 'react';
import { translate } from '@/i18n';
import type { Task } from '../types';
import { useTaskBoardOrdering, type TaskDropPosition } from '../utils/board/boardOrdering';
import { isScopeExpired } from './lib/taskScope';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskColumnOrderOptions = {
  currentProductId: number | null;
  totalTasksByColumn: Record<number, Task[]>;
  isPartialSnapshot: boolean;
  setTasks: TaskWorkspaceState['setTasks'];
  feedback: TaskFeedback;
};

/** The manual card order inside a column, computed from the column's unfiltered contents. */
export function useTaskColumnOrder({
  currentProductId,
  totalTasksByColumn,
  isPartialSnapshot,
  setTasks,
  feedback: { addNotification, locale, reportError },
}: TaskColumnOrderOptions) {
  // Read through a ref because a move is positioned after its request, when the columns may have changed.
  const totalTasksByColumnRef = useRef(totalTasksByColumn);
  totalTasksByColumnRef.current = totalTasksByColumn;
  const getColumnTasks = useCallback((columnId: number) => totalTasksByColumnRef.current[columnId] ?? [], []);
  const reportOrderingError = useCallback(
    (error: unknown) => {
      if (!isScopeExpired(error)) reportError(error);
    },
    [reportError],
  );
  const orderTaskInColumn = useTaskBoardOrdering({
    productId: currentProductId ? Number(currentProductId) : null,
    getColumnTasks,
    setTasks,
    onError: reportOrderingError,
  });

  // While only the first summary page is shown, a column order would be computed from an incomplete list.
  const isPartialRef = useRef(false);
  isPartialRef.current = isPartialSnapshot;
  const positionTaskInColumn = useCallback(
    async (taskId: number, columnId: number, position: TaskDropPosition) => {
      if (isPartialRef.current) {
        addNotification(translate(locale, 'ui.taskManagement.boardStillLoadingOrder'), 'info');
        return;
      }
      return orderTaskInColumn(taskId, columnId, position);
    },
    [addNotification, locale, orderTaskInColumn],
  );

  return { getColumnTasks, positionTaskInColumn };
}
