import type { Status, Todo } from '../types';
import { STATUS_ORDER } from './todoPresentation';

/** Task ids in the order the user dragged them, per column. An empty column follows the selected sort. */
export type BoardOrder = Record<Status, number[]>;
export type TodosByStatus = Record<Status, Todo[]>;

export const emptyBoardOrder = (): BoardOrder => ({ todo: [], 'in-progress': [], done: [] });

/** Drops ids that left their column. Returns the same object when nothing changed. */
export function pruneBoardOrder(order: BoardOrder, todos: Todo[]): BoardOrder {
  const next = emptyBoardOrder();
  STATUS_ORDER.forEach(status => {
    const idsInColumn = new Set(todos.filter(todo => todo.status === status).map(todo => todo.id));
    next[status] = order[status].filter(id => idsInColumn.has(id));
  });
  return STATUS_ORDER.every(status => next[status].length === order[status].length) ? order : next;
}

/** Splits the sorted tasks into columns; tasks without a manual position go last. */
export function groupByStatus(sortedTodos: Todo[], order: BoardOrder): TodosByStatus {
  const column = (status: Status) => {
    const todos = sortedTodos.filter(todo => todo.status === status);
    const positions = new Map(order[status].map((id, index) => [id, index]));
    if (!positions.size) return todos;
    return todos.sort((a, b) => (positions.get(a.id) ?? positions.size) - (positions.get(b.id) ?? positions.size));
  };
  return { todo: column('todo'), 'in-progress': column('in-progress'), done: column('done') };
}

/** Puts a task before `beforeTodoId`, or at the end of the column when that is empty or not in it. */
export function placeInBoard(
  order: BoardOrder,
  columns: TodosByStatus,
  todoId: number,
  targetStatus: Status,
  beforeTodoId: number | null,
): BoardOrder {
  const next = emptyBoardOrder();
  STATUS_ORDER.forEach(status => {
    // The first manual move fixes the order that is currently on screen.
    const ids = order[status].length ? order[status] : columns[status].map(todo => todo.id);
    next[status] = ids.filter(id => id !== todoId);
  });
  const destination = next[targetStatus];
  const insertionIndex = beforeTodoId ? destination.indexOf(beforeTodoId) : -1;
  destination.splice(insertionIndex >= 0 ? insertionIndex : destination.length, 0, todoId);
  return next;
}

export type MoveDirection = 'left' | 'right' | 'up' | 'down';
export type BoardPosition = { status: Status; beforeTodoId: number | null };

/** Where a keyboard move puts a card, or null when it cannot move that way. */
export function keyboardMoveTarget(columns: TodosByStatus, todo: Todo, direction: MoveDirection): BoardPosition | null {
  const statusIndex = STATUS_ORDER.indexOf(todo.status);
  if (direction === 'left' && statusIndex > 0) return { status: STATUS_ORDER[statusIndex - 1], beforeTodoId: null };
  if (direction === 'right' && statusIndex < STATUS_ORDER.length - 1) {
    return { status: STATUS_ORDER[statusIndex + 1], beforeTodoId: null };
  }
  const columnIds = columns[todo.status].map(item => item.id);
  const currentIndex = columnIds.indexOf(todo.id);
  if (currentIndex < 0) return null;
  const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
  if (targetIndex < 0 || targetIndex >= columnIds.length) return null;
  const beforeTodoId = direction === 'up' ? columnIds[targetIndex] : (columnIds[targetIndex + 1] ?? null);
  return { status: todo.status, beforeTodoId };
}
