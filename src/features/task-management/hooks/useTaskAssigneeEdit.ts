import { useRef, useState } from 'react';
import type { User } from '@/context/AuthContext';
import type { AssigneeOption, Task } from '../types';
import { buildTaskAssigneeChange } from '../utils/taskAssignee';
import { isScopeExpired } from './lib/taskScope';
import { useDismissOnMouseDownOutside } from './useDismissOnMouseDownOutside';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskAssigneeEditOptions = {
  currentProductId: number | null;
  user: User | null;
  workspace: Pick<TaskWorkspaceState, 'selectedTask' | 'selectedTaskRef' | 'patchTask' | 'latestCopy'>;
  mutations: Pick<TaskMutations, 'expectedInlineRevision' | 'updateTaskAssignee'>;
  resolveAssigneeOption: (task: Task) => AssigneeOption | null;
  reportError: TaskFeedback['reportError'];
};

/** Assigns a task, and the assignee picker of the open one. */
export function useTaskAssigneeEdit({
  currentProductId,
  user,
  workspace: { selectedTask, selectedTaskRef, patchTask, latestCopy },
  mutations: { expectedInlineRevision, updateTaskAssignee },
  resolveAssigneeOption,
  reportError,
}: TaskAssigneeEditOptions) {
  const [isEditingAssignee, setIsEditingAssignee] = useState(false);
  const [tempAssigneeId, setTempAssigneeId] = useState<number | null>(null);
  const detailAssigneeEditorRef = useRef<HTMLDivElement>(null);

  /** Shared by the detail panel and the card menu ("Assign to me"); resolves true when the change was saved. */
  const assignTask = async (task: Task, option: AssigneeOption | null): Promise<boolean> => {
    if (!currentProductId || !user) return false;
    const baseTask = latestCopy(task);
    try {
      const { payload, patch } = buildTaskAssigneeChange(option);
      await updateTaskAssignee(task.id, { ...payload, expectedRevision: expectedInlineRevision(baseTask) });
      if (selectedTaskRef.current?.id === task.id) selectedTaskRef.current = { ...baseTask, ...patch };
      patchTask(task.id, patch);
      return true;
    } catch (error) {
      if (isScopeExpired(error)) return false;
      console.error('Task update error:', error);
      reportError(error);
      return false;
    }
  };

  const handleStartEditAssignee = () => {
    if (!selectedTask) return;
    const currentOption = resolveAssigneeOption(selectedTask);
    setTempAssigneeId(currentOption?.principalId ?? selectedTask.assigneePrincipalId ?? null);
    setIsEditingAssignee(true);
  };

  const handleCancelEditAssignee = () => {
    setIsEditingAssignee(false);
    setTempAssigneeId(null);
  };

  const handleSaveAssignee = async (option: AssigneeOption | null) => {
    if (!selectedTask) return;
    if (await assignTask(selectedTask, option)) setIsEditingAssignee(false);
  };

  useDismissOnMouseDownOutside(isEditingAssignee, detailAssigneeEditorRef, handleCancelEditAssignee);

  return {
    assignTask,
    isEditingAssignee,
    tempAssigneeId,
    detailAssigneeEditorRef,
    handleStartEditAssignee,
    handleCancelEditAssignee,
    handleSaveAssignee,
  };
}
