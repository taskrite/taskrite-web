import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import type { TaskItem } from '@/features/task-management';
import type { PlanningSnapshot } from '../api/loadPlanningSnapshot';
import { sortByBacklogRank } from '../utils/taskOrder';

const DEFAULT_SECTION_PAGE_SIZE = 20;

/** Loaded tasks of the planning board, by section id. A section may hold only its first pages; see `totals`. */
export function usePlanningGroupState() {
  const [tasks, setTasks] = React.useState<PlanningSnapshot['tasks']>({});
  const [totals, setTotals] = React.useState<PlanningSnapshot['totals']>({});
  const [pages, setPages] = React.useState<PlanningSnapshot['pages']>({});
  const [loading, setLoading] = React.useState(false);
  const applySnapshot = React.useCallback((snapshot: PlanningSnapshot) => {
    setTasks(snapshot.tasks);
    setTotals(snapshot.totals);
    setPages(snapshot.pages);
  }, []);
  return { tasks, setTasks, totals, setTotals, pages, setPages, loading, setLoading, applySnapshot };
}

export type PlanningGroupState = ReturnType<typeof usePlanningGroupState>;

type SectionTaskPage = { items: TaskItem[]; totalCount: number; totalPages: number };

const EMPTY_PAGE: SectionTaskPage = { items: [], totalCount: 0, totalPages: 1 };

/** The page of tasks shown for the section selected in the sprints tab. */
export function useSectionTaskState() {
  const { locale } = useI18n();
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [totalCount, setTotalCount] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [page, setPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(DEFAULT_SECTION_PAGE_SIZE);
  const [loading, setLoading] = React.useState(false);
  const showPage = React.useCallback(
    (result: SectionTaskPage) => {
      setTasks(sortByBacklogRank(result.items, locale));
      setTotalCount(result.totalCount);
      setTotalPages(result.totalPages);
    },
    [locale],
  );
  const clear = React.useCallback(() => showPage(EMPTY_PAGE), [showPage]);
  return {
    tasks,
    setTasks,
    totalCount,
    setTotalCount,
    totalPages,
    page,
    setPage,
    pageSize,
    setPageSize,
    loading,
    setLoading,
    showPage,
    clear,
  };
}

export type SectionTaskState = ReturnType<typeof useSectionTaskState>;
