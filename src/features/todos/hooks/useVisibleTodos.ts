import React from 'react';
import type { Status, Todo } from '../types';
import type { TodosByStatus } from '../utils/boardOrder';
import type { TodoFilters } from '../utils/productivityModel';
import { STATUS_ORDER } from '../utils/todoPresentation';
import type { ViewMode } from './useTodoViewMode';

const BOARD_BATCH = 16;
const LIST_BATCH = 30;
const initialBoardLimits = (): Record<Status, number> => ({
  todo: BOARD_BATCH,
  'in-progress': BOARD_BATCH,
  done: BOARD_BATCH,
});

/** Renders long lists in batches. Changing the filters starts again from the first batch. */
export function useVisibleTodos({
  viewMode,
  filteredTodos,
  columns,
  filters,
}: {
  viewMode: ViewMode;
  filteredTodos: Todo[];
  columns: TodosByStatus;
  filters: TodoFilters;
}) {
  const [listLimit, setListLimit] = React.useState(LIST_BATCH);
  const [boardLimits, setBoardLimits] = React.useState(initialBoardLimits);
  React.useLayoutEffect(() => {
    setListLimit(LIST_BATCH);
    setBoardLimits(initialBoardLimits());
  }, [filters]);
  const displayedTodos = React.useMemo(
    () =>
      viewMode === 'list'
        ? filteredTodos.slice(0, listLimit)
        : STATUS_ORDER.flatMap(status => columns[status].slice(0, boardLimits[status])),
    [viewMode, filteredTodos, listLimit, columns, boardLimits],
  );
  return {
    displayedTodos,
    listLimit,
    boardLimits,
    showMoreRows: () => setListLimit(limit => limit + LIST_BATCH),
    showMoreCards: (status: Status) => setBoardLimits(prev => ({ ...prev, [status]: prev[status] + BOARD_BATCH })),
  };
}
