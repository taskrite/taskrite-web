import { useCallback, useRef } from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { translate } from '@/i18n';
import { createTask, getTaskDetail } from '../api/taskApi';
import type { SprintItem } from '../api/taskData';
import type { AssigneeOption, ProductColumn, Task } from '../types';
import { buildDuplicateTaskPayload } from '../utils/editor/duplicateTask';
import { expectLocalTaskCreate } from '../utils/realtime/localTaskEchoes';
import { buildTaskUpdatePayload } from '../utils/realtime/taskManagementStateUtils';
import { taskHref } from '../utils/taskKey';
import { confirmTaskMove } from './lib/confirmTaskMove';
import { isScopeExpired } from './lib/taskScope';
import type { AppDialog } from './lib/workspaceTypes';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

/** Long enough to reach "Open copy". */
const DUPLICATE_NOTICE_MS = 8000;

type TaskCardCommandsOptions = {
  currentProductId: number | null;
  currentSprint: SprintItem | null;
  columns: ProductColumn[];
  getColumnTasks: (columnId: number) => Array<{ id: number }>;
  setTasks: TaskWorkspaceState['setTasks'];
  mutations: Pick<TaskMutations, 'expectedInlineRevision' | 'updateTask' | 'updateTaskColumn' | 'updateTaskSprints'>;
  /** Resolves true when the assignee was saved. */
  assignTask: (task: Task, assignee: AssigneeOption) => Promise<boolean>;
  /** The signed-in user as an assignee; null when tasks of this product cannot be assigned to them. */
  myAssigneeOption: AssigneeOption | null;
  loadTasks: () => Promise<void>;
  navigate: NavigateFunction;
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

/** Commands that act on a task from the board or the list without opening it. */
export function useTaskCardCommands({
  currentProductId,
  currentSprint,
  columns,
  getColumnTasks,
  setTasks,
  mutations: { expectedInlineRevision, updateTask, updateTaskColumn, updateTaskSprints },
  assignTask,
  myAssigneeOption,
  loadTasks,
  navigate,
  appDialog,
  feedback: { addNotification, locale, reportError },
}: TaskCardCommandsOptions) {
  const reportUnlessExpired = useCallback(
    (error: unknown) => {
      if (!isScopeExpired(error)) reportError(error);
    },
    [reportError],
  );

  const handleCopyTaskCardLink = useCallback(
    (task: Task) => {
      const url = `${window.location.origin}${taskHref(task.id, task.productId)}`;
      void navigator.clipboard
        ?.writeText(url)
        .then(() => addNotification(translate(locale, 'ui.taskManagement.taskLinkCopied'), 'success'))
        .catch(() => addNotification(translate(locale, 'ui.taskCardMenu.linkCopyFailed'), 'error'));
    },
    [addNotification, locale],
  );

  // The column has its own endpoint; a priority change reloads the full task first so a summary row can never
  // overwrite fields it does not carry (description, tags...).
  const handleColumnChange = useCallback(
    async (task: Task, productColumnId: number) => {
      const confirmed = await confirmTaskMove({
        task,
        targetColumnId: productColumnId,
        columns,
        getColumnTasks,
        locale,
        confirm: appDialog.confirm,
      });
      if (!confirmed) return;
      setTasks(current => current.map(item => (item.id === task.id ? { ...item, productColumnId } : item)));
      try {
        await updateTaskColumn(task.id, { productColumnId, expectedRevision: expectedInlineRevision(task) });
      } catch (error: unknown) {
        reportUnlessExpired(error);
        await loadTasks();
      }
    },
    [
      appDialog,
      columns,
      expectedInlineRevision,
      getColumnTasks,
      loadTasks,
      locale,
      reportUnlessExpired,
      setTasks,
      updateTaskColumn,
    ],
  );

  const handlePriorityChange = useCallback(
    async (task: Task, priority: Task['priority']) => {
      if (!currentProductId) return;
      setTasks(current => current.map(item => (item.id === task.id ? { ...item, priority } : item)));
      try {
        const full = (await getTaskDetail(task.id)) as unknown as Task;
        await updateTask(
          task.id,
          buildTaskUpdatePayload(full, currentProductId, { priority, expectedRevision: full.revision }),
        );
      } catch (error: unknown) {
        reportUnlessExpired(error);
      }
      await loadTasks();
    },
    [currentProductId, loadTasks, reportUnlessExpired, setTasks, updateTask],
  );

  /** Creates a task from its title alone in the active sprint and that column; details follow in the drawer. */
  const handleQuickCreateInColumn = useCallback(
    async (column: ProductColumn, title: string) => {
      if (!currentProductId || !currentSprint) return false;
      try {
        await createTask({
          productId: currentProductId,
          title,
          description: '',
          productColumnId: column.id,
          priority: 'medium',
          assignee: '',
          assigneeId: null,
          assigneePrincipalId: null,
          dueDate: null,
          tags: [],
          sprintIds: [currentSprint.id],
          storyPoints: null,
        });
        await loadTasks();
        return true;
      } catch (error: unknown) {
        reportUnlessExpired(error);
        return false;
      }
    },
    [currentProductId, currentSprint, loadTasks, reportUnlessExpired],
  );

  const handleAssignTaskToMe = async (task: Task) => {
    if (!myAssigneeOption) return;
    if (await assignTask(task, myAssigneeOption))
      addNotification(translate(locale, 'ui.taskCardMenu.assignedToMe', { title: task.title }), 'success');
  };

  const handleMoveTaskToBacklog = async (task: Task) => {
    try {
      await updateTaskSprints(task.id, {
        sprintIds: [],
        expectedSprintRevision: task.sprintRevision ?? 0,
        expectedRevision: expectedInlineRevision(task),
      });
      await loadTasks();
      addNotification(translate(locale, 'ui.taskCardMenu.movedToBacklog', { title: task.title }), 'success');
    } catch (error) {
      reportUnlessExpired(error);
    }
  };

  const duplicateRunning = useRef(false);
  /** Creates a copy of the task next to it and offers to open it; the original is left as it is. */
  const handleDuplicateTask = async (task: Task) => {
    if (!currentProductId || duplicateRunning.current) return;
    duplicateRunning.current = true;
    const payload = buildDuplicateTaskPayload(task, currentProductId, translate(locale, 'ui.taskCardMenu.copySuffix'));
    try {
      expectLocalTaskCreate(payload.title);
      const created = await createTask(payload);
      const id = created?.id ?? created?.Id;
      await loadTasks();
      addNotification(
        translate(locale, 'ui.taskCardMenu.duplicated', { title: task.title }),
        'success',
        DUPLICATE_NOTICE_MS,
        undefined,
        id ? translate(locale, 'ui.taskCardMenu.openCopy') : undefined,
        id ? () => navigate(taskHref(id, currentProductId)) : null,
      );
    } catch (error) {
      reportUnlessExpired(error);
    } finally {
      duplicateRunning.current = false;
    }
  };

  return {
    handleCopyTaskCardLink,
    handleColumnChange,
    handlePriorityChange,
    handleQuickCreateInColumn,
    handleAssignTaskToMe: myAssigneeOption ? handleAssignTaskToMe : undefined,
    handleMoveTaskToBacklog,
    handleDuplicateTask,
  };
}
