import { useRef, useState } from 'react';
import type { User } from '@/context/AuthContext';
import { buildTaskUpdatePayload } from '../utils/realtime/taskManagementStateUtils';
import { isScopeExpired } from './lib/taskScope';
import type { TaskFeedback } from './useTaskFeedback';
import type { TaskMutations } from './useTaskMutations';
import type { TaskWorkspaceState } from './useTaskWorkspaceState';

type TaskDescriptionEditOptions = {
  currentProductId: number | null;
  user: User | null;
  workspace: Pick<TaskWorkspaceState, 'selectedTask' | 'selectedTaskRef' | 'patchTask' | 'latestCopy'>;
  mutations: Pick<TaskMutations, 'expectedInlineRevision' | 'updateTask'>;
  reportError: TaskFeedback['reportError'];
};

/** The description draft of the open task. */
export function useTaskDescriptionEdit({
  currentProductId,
  user,
  workspace: { selectedTask, selectedTaskRef, patchTask, latestCopy },
  mutations: { expectedInlineRevision, updateTask },
  reportError,
}: TaskDescriptionEditOptions) {
  const [isEditingDetailDescription, setIsEditingDetailDescription] = useState(false);
  const [editDetailText, setEditDetailText] = useState('');
  const editDetailAreaRef = useRef<HTMLTextAreaElement>(null);

  const handleStartEditDescription = () => {
    if (!selectedTask) return;
    setEditDetailText(selectedTask.description || '');
    setIsEditingDetailDescription(true);
    setTimeout(() => editDetailAreaRef.current?.focus(), 0);
  };

  const handleCancelEditDescription = () => {
    setIsEditingDetailDescription(false);
    setEditDetailText('');
  };

  const handleSaveDescription = async () => {
    if (!selectedTask || !currentProductId || !user) return;
    const baseTask = latestCopy(selectedTask);

    try {
      const payload = buildTaskUpdatePayload(baseTask, currentProductId, {
        description: editDetailText,
        expectedRevision: expectedInlineRevision(baseTask),
      });
      await updateTask(selectedTask.id, payload);

      selectedTaskRef.current = { ...latestCopy(selectedTask), description: editDetailText };
      patchTask(selectedTask.id, { description: editDetailText });
      setIsEditingDetailDescription(false);
    } catch (error) {
      if (isScopeExpired(error)) return;
      console.error('Task update error:', error);
      reportError(error);
    }
  };

  return {
    isEditingDetailDescription,
    editDetailText,
    setEditDetailText,
    editDetailAreaRef,
    handleStartEditDescription,
    handleCancelEditDescription,
    handleSaveDescription,
  };
}
