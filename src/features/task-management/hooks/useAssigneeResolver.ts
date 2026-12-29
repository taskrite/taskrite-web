import { useCallback, useMemo } from 'react';
import type { AssigneeOption, ProjectUserOption, Task } from '../types';

type AssigneeSource = Partial<Task> | null | undefined;

/** Finds the project member behind a task's assignee fields, whichever of them the payload carried. */
export function useAssigneeResolver(projectUsers: ProjectUserOption[], currentUserId: number | null | undefined) {
  const resolveAssigneeOption = useCallback(
    (task?: AssigneeSource): AssigneeOption | null => {
      if (!task) return null;
      if (task.assigneePrincipalId) {
        return projectUsers.find(member => member.principalId === task.assigneePrincipalId) ?? null;
      }
      const userId = task.assigneeUserId || task.assigneeId;
      if (userId) return projectUsers.find(member => member.userId === userId) ?? null;
      return projectUsers.find(member => member.name === task.assignee) ?? null;
    },
    [projectUsers],
  );

  const getTaskAssigneeAvatarUrl = useCallback(
    (task?: AssigneeSource) => {
      if (!task) return null;
      const directAvatar = task.assigneeAvatarUrl ?? task.assigneeProfileImageUrl ?? null;
      if (directAvatar) return directAvatar;
      const option = resolveAssigneeOption(task);
      return option?.avatarUrl ?? option?.profileImageUrl ?? null;
    },
    [resolveAssigneeOption],
  );

  /** "Assign to me" needs the signed-in user among the product's assignable people. */
  const myAssigneeOption = useMemo(
    () => projectUsers.find(option => option.type === 'USER' && option.userId === currentUserId) ?? null,
    [projectUsers, currentUserId],
  );

  return { resolveAssigneeOption, getTaskAssigneeAvatarUrl, myAssigneeOption };
}
