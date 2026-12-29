import React from 'react';
import type { Todo } from '../types';
import {
  compareTodos,
  countPanelFilters,
  createTodoMatcher,
  DEFAULT_FILTERS,
  isViewCustomized,
  type TodoFilters,
} from '../utils/productivityModel';

export function useTodoFilters(todos: Todo[], todayKey: string, locale: string) {
  const [filters, setFilters] = React.useState(DEFAULT_FILTERS);
  const { focus, priority, status, tag, dueDate, sortBy } = filters;
  const search = React.useDeferredValue(filters.search);
  /** What the list shows: the same filters, with the search text following at low priority while typing. */
  const applied = React.useMemo<TodoFilters>(
    () => ({ search, focus, priority, status, tag, dueDate, sortBy }),
    [search, focus, priority, status, tag, dueDate, sortBy],
  );
  const matches = React.useMemo(() => createTodoMatcher(applied, todayKey, locale), [applied, todayKey, locale]);
  const filteredTodos = React.useMemo(
    () => todos.filter(todo => matches(todo)).sort((a, b) => compareTodos(a, b, sortBy)),
    [todos, matches, sortBy],
  );

  return {
    filters,
    applied,
    filteredTodos,
    isCustomized: isViewCustomized(filters),
    panelFilterCount: countPanelFilters(filters),
    changeFilters: (patch: Partial<TodoFilters>) => setFilters(prev => ({ ...prev, ...patch })),
    clearFilters: () => setFilters(DEFAULT_FILTERS),
    /** Whether a task that was just created is missing from the current view. */
    isHidden: (created: Todo) => {
      // The completion time arrives with the next read; until then "completed today" cannot match by date.
      const justCompleted = focus === 'completedToday' && created.status === 'done';
      return !matches(created, justCompleted ? 'completed' : focus);
    },
  };
}
