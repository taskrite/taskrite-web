import type { RefObject } from 'react';
import type { User } from '@/context/AuthContext';
import type { SprintItem } from '../api/taskData';
import type { ProductColumn, Task } from '../types';
import type { TaskDropPosition } from '../utils/board/boardOrdering';
import type { AppDialog } from './lib/workspaceTypes';
import { useTaskBoardDrop } from './useTaskBoardDrop';
import { useTaskBranchFlow } from './useTaskBranchFlow';
import type { useTaskBranchProjects } from './useTaskBranchProjects';
import { useTaskCardDrag } from './useTaskCardDrag';
import type { TaskFeedback } from './useTaskFeedback';
import { useTaskMove } from './useTaskMove';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskBoardMovesOptions = {
  scope: string;
  currentProductId: number | null;
  user: User | null;
  columns: ProductColumn[];
  currentSprint: SprintItem | null;
  scrollContainerRef: RefObject<HTMLDivElement | null>;
  onTaskClick: (task: Task) => void;
  getColumnTasks: (columnId: number) => Array<{ id: number }>;
  positionTaskInColumn: (taskId: number, columnId: number, position: TaskDropPosition) => Promise<void>;
  branchProjects: ReturnType<typeof useTaskBranchProjects>;
  workspace: TaskWorkspaceState;
  mutations: TaskMutations;
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

/** Dragging a card to another place on the board, with the branch dialogs a move can open. */
export function useTaskBoardMoves({
  scope,
  currentProductId,
  user,
  columns,
  currentSprint,
  scrollContainerRef,
  onTaskClick,
  getColumnTasks,
  positionTaskInColumn,
  branchProjects,
  workspace,
  mutations,
  appDialog,
  feedback,
}: TaskBoardMovesOptions) {
  const drag = useTaskCardDrag({ scrollContainerRef, onTaskClick });
  const executeTaskMove = useTaskMove({
    currentProductId,
    user,
    columns,
    getColumnTasks,
    workspace,
    mutations,
    appDialog,
    feedback,
  });
  const { promptForBranch, ...branchFlow } = useTaskBranchFlow({
    scope,
    currentProductId,
    currentSprint,
    projects: branchProjects,
    workspace,
    mutations,
    executeTaskMove,
    positionTaskInColumn,
    feedback,
  });
  const handleDropTask = useTaskBoardDrop({
    currentProductId,
    user,
    columns,
    canLinkTaskBranch: branchProjects.canLinkTaskBranch,
    drag,
    executeTaskMove,
    positionTaskInColumn,
    promptForBranch,
  });
  return { drag, branchFlow, handleDropTask };
}
