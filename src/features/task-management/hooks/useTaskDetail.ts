import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { QueryClient } from '@tanstack/react-query';
import type { User } from '@/context/AuthContext';
import type { SprintItem } from '../api/taskData';
import type { AssigneeOption, ProductColumn, ProjectUserOption, Task } from '../types';
import { isColumnDoneLike } from '../utils/taskDisplay';
import { buildTaskDetailViewModel } from '../utils/viewModels';
import type { AppDialog } from './lib/workspaceTypes';
import type { useOpenTaskPanels } from './useOpenTaskPanels';
import { useTaskAssigneeEdit } from './useTaskAssigneeEdit';
import { useTaskComments } from './useTaskComments';
import { useTaskCommitDiff } from './useTaskCommitDiff';
import { useTaskDescriptionEdit } from './useTaskDescriptionEdit';
import { useTaskDetailNavigation } from './useTaskDetailNavigation';
import { useTaskDocuments } from './useTaskDocuments';
import { useTaskDueDateEdit } from './useTaskDueDateEdit';
import type { TaskFeedback } from './useTaskFeedback';
import { useTaskFieldEdits } from './useTaskFieldEdits';
import { useTaskHistoryPanel } from './useTaskHistoryPanel';
import type { TaskMutations } from './useTaskMutations';
import { useTaskNote } from './useTaskNote';
import { useTaskSubtasks } from './useTaskSubtasks';
import { useTaskTimeTracking } from './useTaskTimeTracking';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskDetailOptions = {
  currentProductId: number | null;
  user: User | null;
  detailVariant: 'modal' | 'page';
  embeddedMode: boolean;
  isEmbedDetail: boolean;
  onEmbeddedClose: (() => void) | undefined;
  workspace: TaskWorkspaceState;
  mutations: TaskMutations;
  panels: ReturnType<typeof useOpenTaskPanels>;
  board: {
    columns: ProductColumn[];
    sprints: SprintItem[];
    sortedSprints: SprintItem[];
    currentSprint: SprintItem | null;
    todayIso: string;
    getColumnTasks: (columnId: number) => Array<{ id: number }>;
    loadTasks: () => Promise<void>;
  };
  projectUsers: ProjectUserOption[];
  resolveAssigneeOption: (task: Task) => AssigneeOption | null;
  maxUploadFileMb: number | null | undefined;
  queryClient: QueryClient;
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

function useCommitDiffPanel(currentProductId: number | null, selectedTask: Task | null, locale: string) {
  const { setCommitDiffModal, ...diff } = useTaskCommitDiff(
    currentProductId,
    selectedTask?.id,
    selectedTask?.branchName,
    locale,
  );
  const commitDiffSectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const focusCommitDiffFile = useCallback(
    (fileId: string) => {
      setCommitDiffModal(current => (current ? { ...current, selectedFileId: fileId } : current));
      window.requestAnimationFrame(() => {
        commitDiffSectionRefs.current[fileId]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    },
    [setCommitDiffModal],
  );
  return { ...diff, setCommitDiffModal, commitDiffSectionRefs, focusCommitDiffFile };
}

function useEscapeToClose(enabled: boolean, onClose: () => void) {
  useEffect(() => {
    if (!enabled) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [enabled, onClose]);
}

/**
 * Everything the open task needs, one hook per panel. `overlayProps` is what the detail drawer and its time entry
 * dialog show; the page adds the parts that belong to the board.
 */
export function useTaskDetail({
  currentProductId,
  user,
  detailVariant,
  embeddedMode,
  isEmbedDetail,
  onEmbeddedClose,
  workspace,
  mutations,
  panels,
  board: { columns, sprints, sortedSprints, currentSprint, todayIso, getColumnTasks, loadTasks },
  projectUsers,
  resolveAssigneeOption,
  maxUploadFileMb,
  queryClient,
  appDialog,
  feedback,
}: TaskDetailOptions) {
  const { selectedTask, showTaskDetail, editDetailTab, setEditDetailTab } = workspace;
  const { reportError, locale } = feedback;
  const commitDiff = useCommitDiffPanel(currentProductId, selectedTask, locale);
  const { assignTask, ...assignee } = useTaskAssigneeEdit({
    currentProductId,
    user,
    workspace,
    mutations,
    resolveAssigneeOption,
    reportError,
  });
  const dueDate = useTaskDueDateEdit({
    currentProductId,
    user,
    workspace,
    updateTask: mutations.updateTask,
    reportError,
  });
  const description = useTaskDescriptionEdit({ currentProductId, user, workspace, mutations, reportError });
  const fields = useTaskFieldEdits({
    currentProductId,
    user,
    columns,
    sprints,
    currentSprint,
    getColumnTasks,
    workspace,
    mutations,
    loadTasks,
    appDialog,
    feedback,
  });
  const subtasks = useTaskSubtasks({ workspace, setSubtasks: panels.setSubtasks, queryClient, reportError });
  const { closeTimeEntryModal, ...timeTracking } = useTaskTimeTracking({
    currentProductId,
    user,
    selectedTask,
    showTaskDetail,
    appDialog,
    feedback,
  });
  const { clearTaskNote, ...note } = useTaskNote({ selectedTask, showTaskDetail, queryClient, feedback });
  const comments = useTaskComments({ user, projectUsers, workspace, queryClient, feedback });
  const navigation = useTaskDetailNavigation({
    currentProductId,
    embeddedMode,
    isEmbedDetail,
    onEmbeddedClose,
    workspace,
    onClosed: clearTaskNote,
    feedback,
  });
  useEscapeToClose(showTaskDetail && detailVariant !== 'page', navigation.handleCloseTaskDetail);
  const documents = useTaskDocuments({
    currentProductId,
    workspace,
    documents: panels,
    visible: editDetailTab === 'documents',
    maxUploadFileMb,
    captureScope: mutations.captureScope,
    appDialog,
    feedback,
  });
  const history = useTaskHistoryPanel(panels.taskHistory, locale);
  const model = useMemo(
    () =>
      buildTaskDetailViewModel({
        selectedTask,
        columns,
        sortedSprints,
        subtasks: panels.subtasks,
        taskHistory: panels.taskHistory,
        todayIso,
        isColumnDone: isColumnDoneLike,
      }),
    [columns, panels.subtasks, panels.taskHistory, selectedTask, sortedSprints, todayIso],
  );

  return {
    assignTask,
    closeTimeEntryModal,
    handleCloseTaskDetail: navigation.handleCloseTaskDetail,
    overlayProps: {
      showTaskDetail,
      selectedTask,
      detailVariant,
      currentDetailTab: editDetailTab,
      setEditDetailTab,
      ...navigation,
      detailTaskColumn: model.detailTaskColumn,
      selectedTaskSprints: model.selectedTaskSprints,
      availableDetailSprints: model.availableDetailSprints,
      isSelectedTaskOverdue: model.isSelectedTaskOverdue,
      selectedTaskLastUpdated: model.selectedTaskLastUpdated,
      selectedTaskActivityCount: model.selectedTaskActivityCount,
      completedSubtasksCount: model.completedSubtasksCount,
      remainingSubtasksCount: model.remainingSubtasksCount,
      subtaskCompletionPercent: model.subtaskCompletionPercent,
      allAssignableOptions: projectUsers,
      shouldPortalDetailDatepicker: true,
      ...description,
      ...fields,
      ...assignee,
      ...dueDate,
      subtasks: panels.subtasks,
      loadingSubtasks: panels.loadingSubtasks,
      fetchSubTasks: panels.fetchSubTasks,
      ...subtasks,
      ...note,
      ...comments,
      maxUploadFileMb,
      loadingCdnFiles: panels.loadingCdnFiles,
      fetchCdnFiles: panels.fetchCdnFiles,
      ...documents,
      ...timeTracking,
      taskCommits: panels.taskCommits,
      loadingTaskCommits: panels.loadingTaskCommits,
      fetchTaskCommits: panels.fetchTaskCommits,
      ...commitDiff,
      loadingTaskHistory: panels.loadingTaskHistory,
      fetchTaskHistory: panels.fetchTaskHistory,
      ...history,
    },
  };
}
