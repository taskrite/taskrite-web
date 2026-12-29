import type { User } from '@/context/AuthContext';
import { CREATE_BRANCH_COOKIE, getCookie } from '@/lib/browser/cookies';
import type { ProductColumn, Task } from '../types';
import type { TaskDropPosition } from '../utils/board/boardOrdering';
import { shouldPromptForTaskBranch } from '../utils/git/gitLabConfig';
import type { PendingBranchMove } from './useTaskBranchFlow';
import type { useTaskMove } from './useTaskMove';

const readBranchPreference = () => {
  try {
    return getCookie(CREATE_BRANCH_COOKIE);
  } catch {
    /* Default prompt only for a connected product. */
    return undefined;
  }
};

type TaskBoardDropOptions = {
  currentProductId: number | null;
  user: User | null;
  columns: ProductColumn[];
  canLinkTaskBranch: boolean;
  drag: { draggedTask: Task | null; dragSource: number | undefined; cleanupDragState: () => void };
  executeTaskMove: ReturnType<typeof useTaskMove>;
  positionTaskInColumn: (taskId: number, columnId: number, position: TaskDropPosition) => Promise<void>;
  promptForBranch: (move: PendingBranchMove) => void;
};

/** Handles a card dropped on a column: reorders it there, or moves it (after the branch prompt when one is due). */
export function useTaskBoardDrop({
  currentProductId,
  user,
  columns,
  canLinkTaskBranch,
  drag: { draggedTask, dragSource, cleanupDragState },
  executeTaskMove,
  positionTaskInColumn,
  promptForBranch,
}: TaskBoardDropOptions) {
  const moveToColumn = async (task: Task, targetColumnId: number, position?: TaskDropPosition) => {
    try {
      await executeTaskMove(task, targetColumnId);
    } catch {
      /* The move already presented its safe error; UI events must not leak the rejection. */
      return;
    }
    if (position) await positionTaskInColumn(task.id, targetColumnId, position);
  };

  return async function handleDropTask(targetColumnId: number, position?: TaskDropPosition) {
    if (!draggedTask || !currentProductId || !user) {
      cleanupDragState();
      return;
    }
    if (dragSource === targetColumnId) {
      cleanupDragState();
      // Same column: only the manual order changes; no task write, no revision bump.
      if (position) await positionTaskInColumn(draggedTask.id, targetColumnId, position);
      return;
    }

    const targetColumn = columns.find(column => column.id === targetColumnId);
    if (
      targetColumn &&
      shouldPromptForTaskBranch(canLinkTaskBranch, targetColumn.status, draggedTask.branchName, readBranchPreference())
    ) {
      promptForBranch({ task: draggedTask, targetColumnId, position });
    } else if (targetColumn) {
      await moveToColumn(draggedTask, targetColumnId, position);
    }
    cleanupDragState();
  };
}
