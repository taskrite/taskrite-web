import { useCallback } from 'react';
import { isScopeExpired } from './lib/taskScope';
import { useTaskDetailPanels, type TaskPanelKind } from './useTaskDetailPanels';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type OpenTaskPanelsOptions = {
  currentProductId: number | null;
  detailVariant: 'modal' | 'page';
  workspace: Pick<TaskWorkspaceState, 'selectedTask' | 'showTaskDetail' | 'editDetailTab'>;
  reportError: TaskFeedback['reportError'];
};

/** The open task's subtasks, documents, history and commits; a failed load is reported once. */
export function useOpenTaskPanels({
  currentProductId,
  detailVariant,
  workspace: { selectedTask, showTaskDetail, editDetailTab },
  reportError,
}: OpenTaskPanelsOptions) {
  const handlePanelError = useCallback(
    (kind: TaskPanelKind, error: unknown) => {
      if (kind === 'cdnFiles' || isScopeExpired(error)) return;
      if (kind === 'commits') console.error('Task commits load error:', error);
      reportError(error);
    },
    [reportError],
  );
  return useTaskDetailPanels({
    taskId: showTaskDetail && selectedTask ? selectedTask.id : null,
    productId: currentProductId,
    branchName: selectedTask?.branchName,
    commitsVisible: detailVariant === 'page' || editDetailTab === 'commits',
    onError: handlePanelError,
  });
}
