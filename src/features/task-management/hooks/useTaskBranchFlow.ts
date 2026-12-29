import { useCallback, useEffect, useState } from 'react';
import { translate } from '@/i18n';
import { createTaskBranch } from '../api/taskApi';
import { normalizeTask, type SprintItem } from '../api/taskData';
import type { Task } from '../types';
import type { TaskDropPosition } from '../utils/board/boardOrdering';
import { buildDefaultBranchName } from '../utils/git/branchNaming';
import { isScopeExpired } from './lib/taskScope';
import type { useTaskBranchProjects } from './useTaskBranchProjects';
import type { TaskFeedback } from './useTaskFeedback';
import type { useTaskMove } from './useTaskMove';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

/** A move that waits for the branch decision; the same column as the task's own means "only link a branch". */
export type PendingBranchMove = { task: Task; targetColumnId: number; position?: TaskDropPosition };

type TaskBranchFlowOptions = {
  scope: string;
  currentProductId: number | null;
  currentSprint: SprintItem | null;
  projects: ReturnType<typeof useTaskBranchProjects>;
  workspace: Pick<
    TaskWorkspaceState,
    | 'selectedTask'
    | 'editingTask'
    | 'setTasks'
    | 'setSelectedTask'
    | 'setEditingTask'
    | 'setFormData'
    | 'deletedTaskIdsRef'
  >;
  mutations: Pick<TaskMutations, 'applyMutation' | 'captureScope' | 'updateTaskColumn'>;
  executeTaskMove: ReturnType<typeof useTaskMove>;
  positionTaskInColumn: (taskId: number, columnId: number, position: TaskDropPosition) => Promise<void>;
  feedback: TaskFeedback;
};

/** Offers a GitLab branch when work on a task starts, creates it and then finishes the move that was waiting. */
export function useTaskBranchFlow({
  scope,
  currentProductId,
  currentSprint,
  projects: { canLinkTaskBranch, selectedGitLabConfig, primeProjectSelection, dropStaleProjectSelection },
  workspace: { selectedTask, editingTask, setTasks, setSelectedTask, setEditingTask, setFormData, deletedTaskIdsRef },
  mutations: { applyMutation, captureScope, updateTaskColumn },
  executeTaskMove,
  positionTaskInColumn,
  feedback: { addNotification, locale, notifyModalSuccess, reportError },
}: TaskBranchFlowOptions) {
  const [showBranchPromptModal, setShowBranchPromptModal] = useState(false);
  const [showBranchNameModal, setShowBranchNameModal] = useState(false);
  const [pendingBranchMove, setPendingBranchMove] = useState<PendingBranchMove | null>(null);
  const [branchDraftName, setBranchDraftName] = useState('');
  const [creatingBranch, setCreatingBranch] = useState(false);

  const forgetPendingMove = useCallback(() => {
    setPendingBranchMove(null);
    setBranchDraftName('');
  }, []);
  const closeBranchPrompt = useCallback(() => {
    setShowBranchPromptModal(false);
    forgetPendingMove();
  }, [forgetPendingMove]);
  const closeBranchNameModal = useCallback(() => {
    setShowBranchNameModal(false);
    forgetPendingMove();
    dropStaleProjectSelection();
  }, [dropStaleProjectSelection, forgetPendingMove]);

  useEffect(() => {
    if (canLinkTaskBranch) return;
    closeBranchPrompt();
    setShowBranchNameModal(false);
  }, [canLinkTaskBranch, closeBranchPrompt, scope]);

  const promptForBranch = (move: PendingBranchMove) => {
    setPendingBranchMove(move);
    setBranchDraftName('');
    setShowBranchPromptModal(true);
  };

  const openBranchNameModal = (branchName: string) => {
    setBranchDraftName(branchName);
    primeProjectSelection();
    setShowBranchNameModal(true);
  };

  const handleDeclineBranchPrompt = async () => {
    if (!pendingBranchMove) {
      setShowBranchPromptModal(false);
      return;
    }

    const { task, targetColumnId, position } = pendingBranchMove;
    closeBranchPrompt();
    try {
      await executeTaskMove(task, targetColumnId);
      if (position) await positionTaskInColumn(task.id, targetColumnId, position);
    } catch {
      /* Reported by the mutation; keep the event handler rejection-free. */
    }
  };

  const handleAcceptBranchPrompt = () => {
    if (!canLinkTaskBranch) return;
    setShowBranchPromptModal(false);
    openBranchNameModal(pendingBranchMove ? buildDefaultBranchName(pendingBranchMove.task, currentSprint?.name) : '');
  };

  const handleOpenBranchModalForDetail = () => {
    if (!selectedTask || !canLinkTaskBranch) return;
    setPendingBranchMove({ task: selectedTask, targetColumnId: selectedTask.productColumnId ?? 0 });
    openBranchNameModal(selectedTask.branchName?.trim() || buildDefaultBranchName(selectedTask, currentSprint?.name));
  };

  const showLinkedBranch = (taskId: number, branchName: string) => {
    setTasks(current => current.map(task => (task.id === taskId ? { ...task, branchName } : task)));
    setSelectedTask(current => (current?.id === taskId ? { ...current, branchName } : current));
    setEditingTask(current => (current?.id === taskId ? { ...current, branchName } : current));
    setFormData(current =>
      selectedTask?.id === taskId || editingTask?.id === taskId ? { ...current, branchName } : current,
    );
  };

  const finishMoveWithBranch = async (move: PendingBranchMove, branchName: string, revision?: string) => {
    const { task, targetColumnId, position } = move;
    if (revision) {
      await updateTaskColumn(task.id, { productColumnId: targetColumnId, expectedRevision: revision });
    } else {
      await executeTaskMove(task, targetColumnId, branchName);
    }
    if (position) void positionTaskInColumn(task.id, targetColumnId, position);
  };

  const handleCreateBranchForMove = async () => {
    if (!pendingBranchMove || !currentProductId || !canLinkTaskBranch) return;
    const { isCurrent } = captureScope();
    const { task, targetColumnId } = pendingBranchMove;
    const shouldMove = targetColumnId !== (task.productColumnId ?? targetColumnId);
    const requestedName = branchDraftName.trim();

    if (!requestedName) {
      addNotification(translate(locale, 'ui.taskManagement.branchNameRequired'), 'error');
      return;
    }
    if (!selectedGitLabConfig) {
      addNotification(translate(locale, 'ui.taskManagement.selectGitlabProjectBefore'), 'error');
      return;
    }

    try {
      setCreatingBranch(true);
      const created = await createTaskBranch({
        expectedRevision: task.revision,
        taskId: task.id,
        productId: currentProductId,
        branchName: requestedName,
        gitLabConfigId: selectedGitLabConfig.id,
        gitLabProjectId: selectedGitLabConfig.projectId,
      });
      if (!isCurrent() || deletedTaskIdsRef.current.has(task.id)) return;
      const branchName = created.branchName ?? created.BranchName ?? requestedName;
      const { revision } = created;
      if (revision && created.task) {
        await applyMutation(async () => ({ revision, task: normalizeTask(created.task) }));
      }

      if (shouldMove) await finishMoveWithBranch(pendingBranchMove, branchName, revision);
      else showLinkedBranch(task.id, branchName);

      setShowBranchNameModal(false);
      forgetPendingMove();
      if (shouldMove) notifyModalSuccess('Branch oluşturuldu ve task taşındı.', 'Branch created and task moved.');
      else notifyModalSuccess('Branch task ile bağlandı.', 'Branch linked to the task.');
    } catch (error: unknown) {
      if (!isCurrent() || isScopeExpired(error)) return;
      reportError(error);
    } finally {
      setCreatingBranch(false);
    }
  };

  return {
    showBranchPromptModal,
    setShowBranchPromptModal,
    showBranchNameModal,
    pendingBranchMove,
    setPendingBranchMove,
    branchDraftName,
    setBranchDraftName,
    creatingBranch,
    isBranchCreateOnlyFlow: Boolean(
      pendingBranchMove &&
      pendingBranchMove.targetColumnId === (pendingBranchMove.task.productColumnId ?? pendingBranchMove.targetColumnId),
    ),
    promptForBranch,
    closeBranchPrompt,
    closeBranchNameModal,
    handleDeclineBranchPrompt,
    handleAcceptBranchPrompt,
    handleOpenBranchModalForDetail,
    handleCreateBranchForMove,
  };
}
