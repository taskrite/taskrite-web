import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { loadPlanningSnapshot, type PlanningSnapshot } from '../api/loadPlanningSnapshot';
import type { SprintSection } from '../types';
import { sortByBacklogRank } from '../utils/taskOrder';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { PlanningGroupState } from './useBacklogTaskState';
import type { ProductScope } from './useProductScope';

/** Reads the requested pages of all planning sections; resolves to null when the result is no longer wanted. */
export type ReadPlanningSnapshot = (desiredPages: Record<string, number>) => Promise<PlanningSnapshot | null>;

export function usePlanningSnapshotReader(
  productId: number | null,
  productScope: ProductScope,
  planningSections: SprintSection[],
): ReadPlanningSnapshot {
  const { locale } = useI18n();
  return React.useCallback(
    async desiredPages => {
      if (!productId) return null;
      return loadPlanningSnapshot({
        productId,
        sections: planningSections,
        desiredPages,
        sortTasks: tasks => sortByBacklogRank(tasks, locale),
        isCurrent: productScope.capture(productId),
      });
    },
    [locale, planningSections, productId, productScope],
  );
}

/** Loads the planning board while it is on screen and again when the set of planning sections changes. */
export function usePlanningGroupLoading({
  productId,
  visible,
  planningSections,
  readSnapshot,
  planningGroups,
  restorePagesRef,
}: {
  productId: number | null;
  visible: boolean;
  planningSections: SprintSection[];
  readSnapshot: ReadPlanningSnapshot;
  planningGroups: PlanningGroupState;
  /** Pages per section to bring back with the first load, after returning from a task. */
  restorePagesRef: React.RefObject<Record<string, number>>;
}) {
  const { locale } = useI18n();
  const { notifyError } = useBacklogNotifications();
  const { applySnapshot, setLoading } = planningGroups;
  // Sections are rebuilt as new objects whenever sprint data arrives; only a change in which sections exist
  // (or how tasks are sorted) needs a new planning read.
  const sectionsKey = planningSections.map(section => `${section.id}:${section.sprintId ?? 0}`).join('|');
  const readSnapshotRef = React.useRef(readSnapshot);
  readSnapshotRef.current = readSnapshot;

  React.useEffect(() => {
    if (!visible || !productId || !sectionsKey) return;
    let cancelled = false;
    const loadGroups = async () => {
      try {
        setLoading(true);
        const snapshot = await readSnapshotRef.current(restorePagesRef.current);
        if (cancelled || !snapshot) return;
        applySnapshot(snapshot);
        restorePagesRef.current = {};
      } catch (err: unknown) {
        if (!cancelled) notifyError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadGroups();
    return () => {
      cancelled = true;
    };
  }, [applySnapshot, locale, notifyError, productId, restorePagesRef, sectionsKey, setLoading, visible]);
}
