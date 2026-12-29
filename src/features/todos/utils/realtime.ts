import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { Priority, Status, SubTodo, Todo } from '../types';
import { field } from '@/lib/api/payload';

export function normalizeRealtimeTodo(raw: unknown): Todo | null {
  const id = Number(field(raw, 'id', 'Id') ?? 0);
  const title = field(raw, 'title', 'Title');
  if (!Number.isInteger(id) || id <= 0 || !title) return null;

  const checklistTotal = field(raw, 'checklistTotal', 'ChecklistTotal');
  return {
    id,
    title: String(title),
    description: field(raw, 'description', 'Description') as Todo['description'],
    priority: (field(raw, 'priority', 'Priority') ?? 'medium') as Priority,
    status: (field(raw, 'status', 'Status') ?? 'todo') as Status,
    dueDate: field(raw, 'dueDate', 'DueDate') as Todo['dueDate'],
    tags: splitTags(field(raw, 'tags', 'Tags')),
    assignee: field(raw, 'assignee', 'Assignee') as Todo['assignee'],
    createdAt: toTime(field(raw, 'createdAt', 'CreatedAt')),
    completedAt: field(raw, 'completedAt', 'CompletedAt') as Todo['completedAt'],
    ...(checklistTotal != null
      ? {
          checklistTotal: checklistTotal as Todo['checklistTotal'],
          checklistCompleted: field(raw, 'checklistCompleted', 'ChecklistCompleted') as Todo['checklistCompleted'],
        }
      : {}),
  };
}

export function mergeTodoCreated(current: Todo[], incoming: Todo) {
  return current.some(todo => todo.id === incoming.id) ? current : [incoming, ...current];
}

export function mergeTodoUpdated(current: Todo[], incoming: Todo) {
  return current.some(todo => todo.id === incoming.id)
    ? current.map(todo => (todo.id === incoming.id ? { ...todo, ...incoming } : todo))
    : [incoming, ...current];
}

export function removeTodo(current: Todo[], todoId: number) {
  return current.filter(todo => todo.id !== todoId);
}

export function normalizeRealtimeSubTodo(raw: unknown): SubTodo | null {
  const id = Number(field(raw, 'id', 'Id') ?? 0);
  const todoId = Number(field(raw, 'todoId', 'TodoId') ?? 0);
  const title = field(raw, 'title', 'Title');
  if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(todoId) || todoId <= 0 || !title) return null;

  return {
    id,
    todoId,
    title: String(title),
    isCompleted: Boolean(field(raw, 'isCompleted', 'IsCompleted') ?? false),
    createdAt: toTime(field(raw, 'createdAt', 'CreatedAt')),
  };
}

export function mergeSubTodoCreated(current: Record<number, SubTodo[]>, incoming: SubTodo) {
  const existing = current[incoming.todoId] || [];
  if (existing.some(item => item.id === incoming.id)) return current;
  return { ...current, [incoming.todoId]: [...existing, incoming] };
}

export function mergeSubTodoUpdated(current: Record<number, SubTodo[]>, incoming: SubTodo) {
  const existing = current[incoming.todoId] || [];
  return {
    ...current,
    [incoming.todoId]: existing.some(item => item.id === incoming.id)
      ? existing.map(item => (item.id === incoming.id ? { ...item, ...incoming } : item))
      : [...existing, incoming],
  };
}

export function removeSubTodo(current: Record<number, SubTodo[]>, todoId: number, subTodoId: number) {
  return {
    ...current,
    [todoId]: (current[todoId] || []).filter(item => item.id !== subTodoId),
  };
}

function splitTags(value: unknown) {
  if (Array.isArray(value))
    return value
      .map(String)
      .map(tag => tag.trim())
      .filter(Boolean);
  return value
    ? String(value)
        .split(',')
        .map(tag => tag.trim())
        .filter(Boolean)
    : [];
}

function toTime(value: unknown) {
  const time = value ? parseBusinessTimestamp(value as string | number).getTime() : Date.now();
  return Number.isNaN(time) ? Date.now() : time;
}
