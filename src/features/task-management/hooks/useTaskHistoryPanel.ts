import { useCallback, useMemo, useState } from 'react';
import type { TaskHistoryEntry } from '../types';
import {
  formatHistoryFieldLabel as formatFieldLabel,
  formatHistoryValue as formatValue,
  formatPickerDate,
} from '../utils/taskDisplay';
import { buildTaskHistoryViewModel, type TaskHistoryFilter } from '../utils/viewModels';

/** Filter, search and grouping of the open task's history. */
export function useTaskHistoryPanel(taskHistory: TaskHistoryEntry[], locale: string) {
  const [historyFilter, setHistoryFilter] = useState<TaskHistoryFilter>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [expandedHistoryGroups, setExpandedHistoryGroups] = useState<Record<string, boolean>>({});
  const localTodayIso = formatPickerDate(new Date());
  const view = useMemo(
    () => buildTaskHistoryViewModel({ taskHistory, historyFilter, historySearch, localTodayIso }),
    [historyFilter, historySearch, localTodayIso, taskHistory],
  );
  const formatHistoryFieldLabel = useCallback((value?: string | null) => formatFieldLabel(value, locale), [locale]);
  const formatHistoryValue = useCallback((value?: string | null) => formatValue(value, locale), [locale]);

  return {
    taskHistory,
    historyFilter,
    setHistoryFilter,
    historySearch,
    setHistorySearch,
    expandedHistoryGroups,
    setExpandedHistoryGroups,
    groupedTaskHistory: view.groupedTaskHistory,
    historyEntriesTodayCount: view.historyEntriesTodayCount,
    latestHistoryEntry: view.latestHistoryEntry,
    topHistoryFieldEntry: view.topHistoryFieldEntry,
    formatHistoryFieldLabel,
    formatHistoryValue,
  };
}
