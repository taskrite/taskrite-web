import type { Status, Todo } from '../../types';
import { emptyBoardOrder, groupByStatus, keyboardMoveTarget, placeInBoard, pruneBoardOrder } from '../boardOrder';

const task = (id: number, status: Status = 'todo'): Todo => ({
  id,
  title: `Task ${id}`,
  status,
  priority: 'medium',
  tags: [],
  createdAt: id,
});
const ids = (todos: Todo[]) => todos.map(todo => todo.id);
const todos = [task(1), task(2), task(3), task(4, 'in-progress'), task(5, 'done')];
const columns = groupByStatus(todos, emptyBoardOrder());

test('columns follow the given sort until a manual order exists; unplaced tasks go last', () => {
  expect(ids(columns.todo)).toEqual([1, 2, 3]);
  expect(ids(columns['in-progress'])).toEqual([4]);
  const ordered = groupByStatus(todos, { ...emptyBoardOrder(), todo: [3, 1] });
  expect(ids(ordered.todo)).toEqual([3, 1, 2]);
});

test('the first move fixes the order on screen and inserts the card before its target', () => {
  const order = placeInBoard(emptyBoardOrder(), columns, 3, 'todo', 1);
  expect(order).toEqual({ todo: [3, 1, 2], 'in-progress': [4], done: [5] });
  expect(placeInBoard(order, columns, 1, 'in-progress', null)).toEqual({
    todo: [3, 2],
    'in-progress': [4, 1],
    done: [5],
  });
  expect(placeInBoard(order, columns, 1, 'done', 999).done).toEqual([5, 1]);
});

test('pruning drops ids that left the column and keeps the object when nothing changed', () => {
  const order = { todo: [1, 2], 'in-progress': [4], done: [] };
  expect(pruneBoardOrder(order, todos)).toBe(order);
  expect(pruneBoardOrder(order, [task(1), task(2, 'done'), task(4, 'in-progress')])).toEqual({
    todo: [1],
    'in-progress': [4],
    done: [],
  });
});

test('keyboard moves change column sideways and position vertically', () => {
  expect(keyboardMoveTarget(columns, task(1), 'right')).toEqual({ status: 'in-progress', beforeTodoId: null });
  expect(keyboardMoveTarget(columns, task(4, 'in-progress'), 'left')).toEqual({ status: 'todo', beforeTodoId: null });
  expect(keyboardMoveTarget(columns, task(2), 'up')).toEqual({ status: 'todo', beforeTodoId: 1 });
  expect(keyboardMoveTarget(columns, task(1), 'down')).toEqual({ status: 'todo', beforeTodoId: 3 });
  expect(keyboardMoveTarget(columns, task(2), 'down')).toEqual({ status: 'todo', beforeTodoId: null });
  expect(keyboardMoveTarget(columns, task(1), 'up')).toBeNull();
  expect(keyboardMoveTarget(columns, task(3), 'down')).toBeNull();
});
