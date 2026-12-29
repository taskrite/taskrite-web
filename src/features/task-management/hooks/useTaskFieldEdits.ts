import type { User } from '@/context/AuthContext';
import { translate } from '@/i18n';
import type { SprintItem } from '../api/taskData';
import { updateTaskPlanning, type TaskPlanningPayload } from '../api/taskPlanningApi';
import type { ProductColumn, Task } from '../types';
import { buildTaskUpdatePayload, isStaleTaskRealtimeUpdate } from '../utils/realtime/taskManagementStateUtils';
import { confirmTaskMove } from './lib/confirmTaskMove';
import { isScopeExpired } from './lib/taskScope';
import { buildSprintPatch, normalizeSprintIds } from './lib/taskSprintPatch';
import type { AppDialog } from './lib/workspaceTypes';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskFieldEditsOptions = {
  currentProductId: number | null;
  user: User | null;
  columns: ProductColumn[];
  sprints: SprintItem[];
  currentSprint: SprintItem | null;
  getColumnTasks: (columnId: number) => Array<{ id: number }>;
  workspace: Pick<
    TaskWorkspaceState,
    'selectedTask' | 'selectedTaskRef' | 'setTasks' | 'setSelectedTask' | 'patchTask' | 'latestCopy'
  >;
  mutations: Pick<TaskMutations, 'expectedInlineRevision' | 'updateTask' | 'updateTaskColumn' | 'updateTaskSprints'>;
  loadTasks: () => Promise<void>;
  appDialog: AppDialog;
  feedback: TaskFeedback;
};

/** Saves the fields of the open task that are edited in place and need no draft of their own on the page. */
export function useTaskFieldEdits({
  currentProductId,
  user,
  columns,
  sprints,
  currentSprint,
  getColumnTasks,
  workspace: { selectedTask, selectedTaskRef, setTasks, setSelectedTask, patchTask, latestCopy },
  mutations: { expectedInlineRevision, updateTask, updateTaskColumn, updateTaskSprints },
  loadTasks,
  appDialog,
  feedback: { addNotification, locale, reportError },
}: TaskFieldEditsOptions) {
  /** Shows an edit before it is saved. */
  const showOptimistic = (nextTask: Task, patch: Partial<Task>) => {
    selectedTaskRef.current = nextTask;
    setTasks(current => current.map(task => (task.id === nextTask.id ? { ...task, ...patch } : task)));
    setSelectedTask(nextTask);
  };

  const saveOptimistically = async (patch: Partial<Pick<Task, 'title' | 'priority'>>) => {
    if (!selectedTask || !currentProductId || !user) return;
    const previousTask = latestCopy(selectedTask);
    const nextTask = { ...previousTask, ...patch };
    const patchKeys = Object.keys(patch) as Array<keyof typeof patch>;
    showOptimistic(nextTask, patch);

    try {
      await updateTask(
        selectedTask.id,
        buildTaskUpdatePayload(previousTask, currentProductId, {
          ...patch,
          expectedRevision: expectedInlineRevision(previousTask),
        }),
      );
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Inline task update error:', error);
      const previousValues = Object.fromEntries(patchKeys.map(key => [key, previousTask[key]])) as Partial<Task>;
      // Only a copy that still shows this edit goes back; a newer change made meanwhile stays.
      const rollBack = (task: Task) =>
        !isStaleTaskRealtimeUpdate(previousTask, task) && patchKeys.every(key => task[key] === nextTask[key])
          ? { ...task, ...previousValues }
          : task;
      setTasks(current => current.map(task => (task.id === previousTask.id ? rollBack(task) : task)));
      setSelectedTask(current => {
        if (!current || current.id !== previousTask.id) return current;
        const restored = rollBack(current);
        selectedTaskRef.current = restored;
        return restored;
      });
      reportError(error);
    }
  };

  const handleSaveTitle = async (title: string) => {
    const nextTitle = title.trim();
    if (!selectedTask || !nextTitle || nextTitle === selectedTask.title) return;
    await saveOptimistically({ title: nextTitle });
  };

  const handleSavePriority = async (priority: Task['priority']) => {
    if (!selectedTask || priority === selectedTask.priority) return;
    await saveOptimistically({ priority });
  };

  const handleSaveColumnId = async (productColumnId: number) => {
    if (!selectedTask || !currentProductId || !user || productColumnId === selectedTask.productColumnId) return;
    if (!columns.some(column => column.id === productColumnId)) return;

    const previousTask = latestCopy(selectedTask);
    const confirmed = await confirmTaskMove({
      task: previousTask,
      targetColumnId: productColumnId,
      columns,
      getColumnTasks,
      locale,
      confirm: appDialog.confirm,
    });
    if (!confirmed) return;
    showOptimistic({ ...previousTask, productColumnId }, { productColumnId });

    try {
      await updateTaskColumn(selectedTask.id, {
        productColumnId,
        expectedRevision: expectedInlineRevision(previousTask),
      });
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Task column update error:', error);
      if (selectedTaskRef.current?.id === previousTask.id) selectedTaskRef.current = previousTask;
      patchTask(previousTask.id, { productColumnId: previousTask.productColumnId });
      reportError(error);
    }
  };

  const handleSaveStoryPoints = async (storyPoints: number | null) => {
    if (!selectedTask || !currentProductId || !user) return;
    const baseTask = latestCopy(selectedTask);

    try {
      await updateTask(selectedTask.id, buildTaskUpdatePayload(baseTask, currentProductId, { storyPoints }));
      if (selectedTaskRef.current?.id === selectedTask.id) selectedTaskRef.current = { ...baseTask, storyPoints };
      patchTask(selectedTask.id, { storyPoints });
      addNotification(translate(locale, 'ui.taskManagement.storyPointsUpdated'), 'success');
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Task story point update error:', error);
      reportError(error);
    }
  };

  /** Saves type, epic, acceptance criteria and estimates as one set; throws so the caller can keep its draft. */
  const handleSavePlanning = async (changes: Partial<Omit<TaskPlanningPayload, 'expectedRevision'>>) => {
    if (!selectedTask) return;
    const baseTask = latestCopy(selectedTask);
    try {
      const saved = await updateTaskPlanning(selectedTask.id, {
        expectedRevision: baseTask.revision,
        taskType: baseTask.taskType ?? 'task',
        parentTaskId: baseTask.parentTaskId ?? null,
        acceptanceCriteria: baseTask.acceptanceCriteria ?? null,
        originalEstimateMinutes: baseTask.originalEstimateMinutes ?? null,
        remainingEstimateMinutes: baseTask.remainingEstimateMinutes ?? null,
        ...changes,
      });
      const planning: Partial<Task> = {
        revision: saved.revision ?? baseTask.revision,
        taskType: saved.taskType ?? 'task',
        parentTaskId: saved.parentTaskId ?? null,
        parentTaskTitle: saved.parentTaskTitle ?? null,
        acceptanceCriteria: saved.acceptanceCriteria ?? null,
        originalEstimateMinutes: saved.originalEstimateMinutes ?? null,
        remainingEstimateMinutes: saved.remainingEstimateMinutes ?? null,
        openBlockerCount: saved.openBlockerCount ?? baseTask.openBlockerCount,
      };
      selectedTaskRef.current = { ...baseTask, ...planning };
      patchTask(selectedTask.id, planning);
      addNotification(translate(locale, 'taskPlanning.saved'), 'success');
    } catch (error) {
      if (isScopeExpired(error)) return;
      reportError(error);
      throw error;
    }
  };

  const handleSaveSprints = async (requestedSprintIds: number[]) => {
    if (!selectedTask) return;
    const sprintIds = normalizeSprintIds(requestedSprintIds);

    try {
      await updateTaskSprints(selectedTask.id, {
        sprintIds,
        expectedSprintRevision: selectedTask.sprintRevision ?? 0,
        expectedRevision: expectedInlineRevision(selectedTask),
      });

      const patch = buildSprintPatch(selectedTask, sprintIds, sprints, currentSprint?.id);
      setTasks(current => current.map(task => (task.id === selectedTask.id ? { ...task, ...patch } : task)));
      setSelectedTask(current => (current?.id === selectedTask.id ? { ...current, ...patch } : current));
      if (selectedTaskRef.current?.id === selectedTask.id) {
        selectedTaskRef.current = { ...selectedTaskRef.current, ...patch };
      }
      addNotification(
        translate(locale, `ui.taskBacklogList.${sprintIds.length === 0 ? 'taskMovedBacklog' : 'taskSprintsUpdated'}`),
        'success',
      );
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Task sprint update error:', error);
      reportError(error);
      if ((error as { status?: number }).status === 409) await loadTasks();
    }
  };

  return {
    handleSaveTitle,
    handleSavePriority,
    handleSaveColumnId,
    handleSaveStoryPoints,
    handleSavePlanning,
    handleSaveSprints,
  };
}
