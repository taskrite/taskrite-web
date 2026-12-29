import React from 'react';
import type { Status, Todo } from '../types';
import { emptyBoardOrder, groupByStatus, placeInBoard, pruneBoardOrder } from '../utils/boardOrder';

/** Board columns with the order the user dragged cards into. The order lasts until the sort or filters are reset. */
export function useBoardOrder(todos: Todo[], filteredTodos: Todo[]) {
  const [order, setOrder] = React.useState(emptyBoardOrder);
  React.useEffect(() => {
    setOrder(prev => pruneBoardOrder(prev, todos));
  }, [todos]);
  const columns = React.useMemo(() => groupByStatus(filteredTodos, order), [order, filteredTodos]);
  return {
    columns,
    placeTodo: (todoId: number, status: Status, beforeTodoId: number | null) =>
      setOrder(prev => placeInBoard(prev, columns, todoId, status, beforeTodoId)),
    resetOrder: () => setOrder(emptyBoardOrder()),
  };
}
