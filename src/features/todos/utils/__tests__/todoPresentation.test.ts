import type { SubTodo, Todo } from '../../types';
import { buildTodoHistory, countChecklist, formatRelativeDate } from '../todoPresentation';

const t = (key: string, params?: Record<string, string | number>) =>
  params ? `${key}:${Object.values(params).join('/')}` : key;
const todo: Todo = { id: 7, title: 'Task', status: 'todo', priority: 'low', tags: [], createdAt: 1 };
const item = (id: number, isCompleted: boolean): SubTodo => ({
  id,
  todoId: 7,
  title: `Item ${id}`,
  isCompleted,
  createdAt: 1,
});

test('checklist counts prefer loaded items over the summary and keep an unknown total', () => {
  expect(
    countChecklist({ ...todo, checklistTotal: 5, checklistCompleted: 4 }, [item(1, true), item(2, false)]),
  ).toEqual({ total: 2, done: 1 });
  expect(countChecklist({ ...todo, checklistTotal: 5, checklistCompleted: 4 }, undefined)).toEqual({
    total: 5,
    done: 4,
  });
  expect(countChecklist(todo, undefined)).toEqual({ total: undefined, done: 0 });
});

test('relative deadlines name the near days and count the others', () => {
  const label = (date?: string) => formatRelativeDate(date, t, '2026-11-09');
  expect(label()).toBe('todos.dateLabels.notScheduled');
  expect(label('nonsense')).toBe('todos.dateLabels.notScheduled');
  expect(label('2026-11-06')).toBe('todos.dateLabels.overdueWithCount:3');
  expect(label('2026-11-08')).toBe('todosWave.oneDayOverdue');
  expect(label('2026-11-09')).toBe('todos.dateLabels.today');
  expect(label('2026-11-10')).toBe('todos.dateLabels.tomorrow');
  expect(label('2026-11-14')).toBe('todos.dateLabels.leftWithCount:5');
});

test('history lists only the facts the task has', () => {
  expect(buildTodoHistory(todo, [], t, 'en').map(entry => entry.id)).toEqual(['created-7', 'status-7']);
  const full = buildTodoHistory({ ...todo, dueDate: '2026-11-09' }, [item(1, true), item(2, false)], t, 'en');
  expect(full.map(entry => entry.id)).toEqual(['created-7', 'status-7', 'due-7', 'checklist-7']);
  expect(full[3].title).toBe('todos.enterprise.historyChecklist:1/2');
});
