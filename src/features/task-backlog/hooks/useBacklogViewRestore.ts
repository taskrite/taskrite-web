import React from 'react';
import { useLocation } from 'react-router-dom';
import { readBacklogTaskId, readBacklogTransient } from '../utils/backlogNavigationState';
import type { PlanningGroupState } from './useBacklogTaskState';

const STORAGE_KEY = 'taskrite.backlog.context';

/** Brings the board back as it was (open sections, loaded pages, scroll position) after a task was opened from it. */
export function useBacklogViewRestore({
  productId,
  expandedSections,
  setExpandedSections,
  planningGroups,
}: {
  productId: number | null;
  expandedSections: Record<string, boolean>;
  setExpandedSections: (sections: Record<string, boolean>) => void;
  planningGroups: PlanningGroupState;
}) {
  const location = useLocation();
  const { tasks, pages, loading } = planningGroups;
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const restorePagesRef = React.useRef<Record<string, number>>({});
  const restoreScrollRef = React.useRef<number | null>(null);
  const restoredProductRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    if (
      !productId ||
      readBacklogTaskId(location.search) ||
      restoredProductRef.current === productId ||
      new URLSearchParams(location.search).get('bkRestore') !== '1'
    )
      return;
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(STORAGE_KEY);
    } catch {
      return;
    }
    const saved = readBacklogTransient(raw, productId);
    if (!saved) return;
    restoredProductRef.current = productId;
    setExpandedSections(saved.expandedSections);
    restorePagesRef.current = saved.groupPages;
    restoreScrollRef.current = saved.scrollTop;
  }, [location.search, productId, setExpandedSections]);

  React.useEffect(() => {
    if (loading || Object.keys(tasks).length === 0 || restoreScrollRef.current == null) return;
    const target = restoreScrollRef.current;
    restoreScrollRef.current = null;
    requestAnimationFrame(() => {
      if (scrollRef.current) scrollRef.current.scrollTop = target;
    });
  }, [loading, tasks]);

  const saveContext = React.useCallback(() => {
    if (!productId) return;
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          productId,
          expandedSections,
          groupPages: pages,
          scrollTop: scrollRef.current?.scrollTop ?? 0,
        }),
      );
    } catch {
      /* Storage may be unavailable; URL state still restores shareable filters. */
    }
  }, [expandedSections, pages, productId]);

  return { scrollRef, restorePagesRef, saveContext };
}
