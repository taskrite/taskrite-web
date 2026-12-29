import { useEffect, useRef, useState } from 'react';
import type { User } from '@/context/AuthContext';
import { buildTaskUpdatePayload } from '../utils/realtime/taskManagementStateUtils';
import { isScopeExpired } from './lib/taskScope';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskDueDateEditOptions = {
  currentProductId: number | null;
  user: User | null;
  workspace: Pick<TaskWorkspaceState, 'selectedTask' | 'selectedTaskRef' | 'patchTask' | 'latestCopy'>;
  updateTask: TaskMutations['updateTask'];
  reportError: TaskFeedback['reportError'];
};

/** The due date picker of the open task; its calendar opens together with the editor. */
export function useTaskDueDateEdit({
  currentProductId,
  user,
  workspace: { selectedTask, selectedTaskRef, patchTask, latestCopy },
  updateTask,
  reportError,
}: TaskDueDateEditOptions) {
  const [isEditingDueDate, setIsEditingDueDate] = useState(false);
  const [tempDueDate, setTempDueDate] = useState('');
  const detailDueDateEditorRef = useRef<HTMLDivElement>(null);

  const handleStartEditDueDate = () => {
    if (!selectedTask) return;
    setTempDueDate(selectedTask.dueDate);
    setIsEditingDueDate(true);
  };

  const handleCancelEditDueDate = () => {
    setIsEditingDueDate(false);
    setTempDueDate('');
  };

  const handleSaveDueDate = async (dueDate: string) => {
    if (!selectedTask || !currentProductId || !user) return;
    const baseTask = latestCopy(selectedTask);

    try {
      await updateTask(selectedTask.id, buildTaskUpdatePayload(baseTask, currentProductId, { dueDate }));
      selectedTaskRef.current = { ...baseTask, dueDate };
      patchTask(selectedTask.id, { dueDate });
      setIsEditingDueDate(false);
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Task update error:', error);
      reportError(error);
    }
  };

  useEffect(() => {
    if (!isEditingDueDate) return;
    const frameId = requestAnimationFrame(() => {
      const input = detailDueDateEditorRef.current?.querySelector('input');
      input?.focus();
      input?.click();
    });
    return () => cancelAnimationFrame(frameId);
  }, [isEditingDueDate]);

  return {
    isEditingDueDate,
    tempDueDate,
    setTempDueDate,
    detailDueDateEditorRef,
    handleStartEditDueDate,
    handleCancelEditDueDate,
    handleSaveDueDate,
  };
}
