import { useMemo } from 'react';
import type { ProductColumn, ProjectUserOption, Task } from '../types';
import { isColumnDoneLike } from '../utils/taskDisplay';
import { buildTeamWorkloadViewModel } from '../utils/viewModels';

type TaskEditorInsightsOptions = {
  formData: Partial<Task>;
  editingTask: Task | null;
  tasks: Task[];
  columns: ProductColumn[];
  projectUsers: ProjectUserOption[];
  /** A new task needs an active sprint or the backlog to land in. */
  hasDestination: boolean;
};

/** What the task dialog shows next to its fields: the picked column and how busy the possible assignees are. */
export function useTaskEditorInsights({
  formData,
  editingTask,
  tasks,
  columns,
  projectUsers,
  hasDestination,
}: TaskEditorInsightsOptions) {
  const teamWorkload = useMemo(
    () =>
      buildTeamWorkloadViewModel({
        users: projectUsers,
        tasks,
        columns,
        currentTaskId: editingTask?.id ?? null,
        formData,
        isUserAssigneeSelected: (formData.assigneeType ?? 'USER') === 'USER',
        isColumnDone: isColumnDoneLike,
      }),
    [columns, editingTask?.id, formData, projectUsers, tasks],
  );
  return {
    selectedTaskColumnOption: columns.find(column => column.id === formData.productColumnId) ?? null,
    activeTaskStoryPoint: formData.storyPoints ?? null,
    isTaskFormReady: Boolean(formData.title?.trim() && formData.productColumnId && (editingTask || hasDestination)),
    recommendedAssignees: teamWorkload.recommendedAssignees,
    selectedAssigneeWorkload: teamWorkload.selectedAssigneeWorkload,
    selectedAssigneeRank: teamWorkload.selectedAssigneeRank,
    leastBusyAssignee: teamWorkload.leastBusyAssignee,
    suggestedAssigneeGap: teamWorkload.suggestedAssigneeGap,
  };
}
