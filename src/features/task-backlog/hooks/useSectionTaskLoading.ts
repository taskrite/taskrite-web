import React from 'react';
import { fetchTaskSummaryPage } from '@/features/task-management';
import type { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import type { SprintSection } from '../types';
import { useBacklogNotifications } from './useBacklogNotifications';
import type { SectionTaskState } from './useBacklogTaskState';

/** Loads the visible page of the selected section and returns to the first page when another one is selected. */
export function useSectionTaskLoading({
  productId,
  scope,
  selectedSectionId,
  currentSection,
  sectionTasks,
}: {
  productId: number | null;
  scope: ReturnType<typeof useWorkspaceAsyncScope>;
  selectedSectionId: string;
  currentSection: SprintSection;
  sectionTasks: SectionTaskState;
}) {
  const { notifyError } = useBacklogNotifications();
  const { clear, page, pageSize, setLoading, setPage, showPage } = sectionTasks;

  React.useEffect(() => {
    setPage(1);
  }, [selectedSectionId, setPage]);

  // currentSection is a fresh object each time sections are rebuilt; refetch only when it names another one.
  const currentSectionRef = React.useRef(currentSection);
  currentSectionRef.current = currentSection;
  const currentSectionKey = `${currentSection.id}:${currentSection.sprintId ?? 0}`;

  React.useEffect(() => {
    const controller = new AbortController();
    const ownsScope = scope.capture();
    const isCurrent = () => !controller.signal.aborted && ownsScope();
    const loadPage = async () => {
      if (!productId) {
        clear();
        return;
      }
      try {
        setLoading(true);
        const result = await fetchTaskSummaryPage(productId, {
          sprintId: currentSectionRef.current.sprintId ?? 0,
          page,
          pageSize,
          signal: controller.signal,
        });
        if (isCurrent()) showPage(result);
      } catch (err: unknown) {
        if (isCurrent()) {
          clear();
          notifyError(err);
        }
      } finally {
        if (isCurrent()) setLoading(false);
      }
    };
    void loadPage();
    return () => controller.abort();
  }, [clear, currentSectionKey, notifyError, page, pageSize, productId, scope, setLoading, showPage]);
}
