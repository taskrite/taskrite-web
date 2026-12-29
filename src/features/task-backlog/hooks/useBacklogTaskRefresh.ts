import React from 'react';
import { fetchTaskSummaryPage } from '@/features/task-management';
import type { SprintSection } from '../types';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { PlanningGroupState, SectionTaskState } from './useBacklogTaskState';
import type { ReadPlanningSnapshot } from './usePlanningGroupLoading';

/** Reloads everything on screen, without loading states, each time `refreshVersion` increases. */
export function useBacklogTaskRefresh({
  refreshVersion,
  paused,
  productId,
  sections,
  selectedSectionId,
  readSnapshot,
  planningGroups,
  sectionTasks,
}: {
  refreshVersion: number;
  /** While a local change is being saved, fresh data would overwrite its optimistic state. */
  paused: boolean;
  productId: number | null;
  sections: SprintSection[];
  selectedSectionId: string;
  readSnapshot: ReadPlanningSnapshot;
  planningGroups: PlanningGroupState;
  sectionTasks: SectionTaskState;
}) {
  const { notifyError } = useBacklogNotifications();
  const { applySnapshot } = planningGroups;
  const { page, pageSize, showPage } = sectionTasks;
  const loadedPagesRef = React.useRef(planningGroups.pages);
  loadedPagesRef.current = planningGroups.pages;

  React.useEffect(() => {
    if (refreshVersion === 0 || !productId || paused) return;
    let cancelled = false;
    const refresh = async () => {
      try {
        const [snapshot, sectionPage] = await Promise.all([
          readSnapshot(loadedPagesRef.current),
          fetchTaskSummaryPage(productId, {
            sprintId: sections.find(section => section.id === selectedSectionId)?.sprintId ?? 0,
            page,
            pageSize,
          }),
        ]);
        if (cancelled) return;
        if (snapshot) applySnapshot(snapshot);
        showPage(sectionPage);
      } catch (err: unknown) {
        if (!cancelled) notifyError(err);
      }
    };
    void refresh();
    return () => {
      cancelled = true;
    };
  }, [
    applySnapshot,
    notifyError,
    page,
    pageSize,
    paused,
    productId,
    readSnapshot,
    refreshVersion,
    sections,
    selectedSectionId,
    showPage,
  ]);
}
