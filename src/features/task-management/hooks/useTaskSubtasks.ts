import type { QueryClient } from '@tanstack/react-query';
import { createTaskSubTask, deleteTaskSubTask, updateTaskSubTask } from '../api/taskApi';
import { taskQueryKeys } from '../api/taskQueries';
import type { SubTask } from '../types';
import { mergeSubtasksUnique, normalizeSubTaskPayload } from '../utils/realtime/taskManagementStateUtils';
import { isScopeExpired } from './lib/taskScope';
import type { StateSetter } from './lib/workspaceTypes';
import { useTaskDraft } from './useTaskDraft';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskSubtasksOptions = {
  workspace: Pick<TaskWorkspaceState, 'selectedTask' | 'setSelectedTask'>;
  setSubtasks: StateSetter<SubTask[]>;
  queryClient: QueryClient;
  reportError: TaskFeedback['reportError'];
};

/** Adds, renames, completes and deletes subtasks of the open task. */
export function useTaskSubtasks({
  workspace: { selectedTask, setSelectedTask },
  setSubtasks,
  queryClient,
  reportError,
}: TaskSubtasksOptions) {
  const [newSubTaskTitle, setNewSubTaskTitle, clearSentTitle] = useTaskDraft(selectedTask?.id);

  const refreshCachedTask = (taskId: number) => {
    void queryClient.invalidateQueries({ queryKey: taskQueryKeys.subtasks(taskId) });
    void queryClient.invalidateQueries({ queryKey: taskQueryKeys.detail(taskId) });
    void queryClient.invalidateQueries({ queryKey: taskQueryKeys.history(taskId) });
  };

  /** Changes the open panel and the copy the task itself carries. */
  const changeSubtasks = (taskId: number, change: (subtasks: SubTask[]) => SubTask[]) => {
    setSubtasks(change);
    setSelectedTask(current =>
      current?.id === taskId ? { ...current, subtasks: change(current.subtasks || []) } : current,
    );
  };

  const reportUnlessExpired = (error: unknown) => {
    if (!isScopeExpired(error)) reportError(error);
  };

  const handleAddSubTask = async () => {
    if (!newSubTaskTitle.trim() || !selectedTask) return;
    try {
      const result = await createTaskSubTask(selectedTask.id, { title: newSubTaskTitle, assignee: '' });
      const payload = result?.subTask ?? result?.SubTask ?? result?.data ?? result?.Data ?? result?.item ?? result;
      const created = normalizeSubTaskPayload(payload, selectedTask.id, newSubTaskTitle);
      changeSubtasks(selectedTask.id, subtasks => mergeSubtasksUnique(subtasks, [created]));
      refreshCachedTask(selectedTask.id);
      clearSentTitle(newSubTaskTitle);
    } catch (error) {
      reportUnlessExpired(error);
    }
  };

  const handleEditSubTask = async (subtask: SubTask, requestedTitle: string): Promise<boolean> => {
    const title = requestedTitle.trim();
    if (!selectedTask || !title) return false;
    try {
      await updateTaskSubTask(selectedTask.id, subtask.id, { title, isCompleted: subtask.isCompleted });
      changeSubtasks(selectedTask.id, subtasks =>
        subtasks.map(item => (Number(item.id) === Number(subtask.id) ? { ...item, title } : item)),
      );
      refreshCachedTask(selectedTask.id);
      return true;
    } catch (error) {
      reportUnlessExpired(error);
      return false;
    }
  };

  const handleToggleSubTask = async (subtask: SubTask) => {
    if (!selectedTask) return;
    const show = (shown: SubTask) =>
      setSubtasks(current => current.map(item => (Number(item.id) === subtask.id ? shown : item)));
    const isCompleted = !subtask.isCompleted;
    show({ ...subtask, isCompleted });
    try {
      await updateTaskSubTask(selectedTask.id, subtask.id, { title: subtask.title, isCompleted });
      refreshCachedTask(selectedTask.id);
    } catch (error) {
      if (isScopeExpired(error)) return;
      show(subtask);
      reportError(error);
    }
  };

  const handleDeleteSubTask = async (subtaskId: number) => {
    if (!selectedTask) return;
    setSubtasks(current => current.filter(item => Number(item.id) !== subtaskId));
    try {
      await deleteTaskSubTask(selectedTask.id, subtaskId);
      refreshCachedTask(selectedTask.id);
    } catch (error) {
      reportUnlessExpired(error);
    }
  };

  return {
    newSubTaskTitle,
    setNewSubTaskTitle,
    handleAddSubTask,
    handleEditSubTask,
    handleToggleSubTask,
    handleDeleteSubTask,
  };
}
