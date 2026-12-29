import React from 'react';
import type { BacklogQueryState } from '../utils/backlogNavigationState';

/** Tasks ticked for a bulk move, the planning section each was ticked in and the chosen target section. */
export function useTaskSelection(view: BacklogQueryState) {
  const [taskIds, setTaskIds] = React.useState<number[]>([]);
  const [sourceSectionIds, setSourceSectionIds] = React.useState<Record<number, string>>({});
  const [targetSectionId, setTargetSectionId] = React.useState<string | null>(null);

  // Another filter or section shows other tasks; a selection the user cannot see must not be moved.
  React.useEffect(() => {
    setTaskIds([]);
    setSourceSectionIds({});
    setTargetSectionId(null);
  }, [view.search, view.priority, view.status, view.assignee, view.readiness, view.sort, view.section]);

  const replace = (nextTaskIds: number[], nextSources: Record<number, string> = {}) => {
    setTaskIds(nextTaskIds);
    setSourceSectionIds(nextSources);
  };

  const toggle = (taskId: number, sourceSectionId?: string) => {
    const wasSelected = taskIds.includes(taskId);
    setTaskIds(current => (wasSelected ? current.filter(id => id !== taskId) : [...current, taskId]));
    setSourceSectionIds(current => {
      const next = { ...current };
      if (wasSelected) delete next[taskId];
      else if (sourceSectionId) next[taskId] = sourceSectionId;
      return next;
    });
  };

  return {
    taskIds,
    setTaskIds,
    sourceSectionIds,
    targetSectionId,
    setTargetSectionId,
    toggle,
    replace,
    clear: () => replace([]),
  };
}

export type TaskSelection = ReturnType<typeof useTaskSelection>;
