import { ensureApiSuccess } from '@/lib/api/apiErrors';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { Priority, Status, SubTodo, Todo, TodoPayload } from '../types';

/** Todo row as the API returns it: tags are a comma-separated string, timestamps are business-time strings. */
export type TodoDto = {
  id: number;
  title: string;
  description?: string | null;
  priority: string;
  status: string;
  dueDate?: string | null;
  tags?: string | null;
  assignee?: string | null;
  createdAt: string;
  completedAt?: string | null;
  checklistTotal?: number | null;
  checklistCompleted?: number | null;
};
export type SubTodoDto = { id: number; todoId: number; title: string; isCompleted: boolean; createdAt: string };

export function mapTodo(raw: TodoDto): Todo {
  return {
    id: raw.id,
    title: raw.title,
    description: raw.description ?? undefined,
    priority: raw.priority as Priority,
    status: raw.status as Status,
    dueDate: raw.dueDate ?? undefined,
    tags: raw.tags
      ? String(raw.tags)
          .split(',')
          .map(tag => tag.trim())
          .filter(Boolean)
      : [],
    assignee: raw.assignee ?? undefined,
    createdAt: parseBusinessTimestamp(raw.createdAt).getTime(),
    completedAt: raw.completedAt ?? undefined,
    checklistTotal: raw.checklistTotal ?? undefined,
    checklistCompleted: raw.checklistCompleted ?? undefined,
  };
}

function mapSubTodo(raw: SubTodoDto): SubTodo {
  return {
    id: raw.id,
    todoId: raw.todoId,
    title: raw.title,
    isCompleted: raw.isCompleted,
    createdAt: parseBusinessTimestamp(raw.createdAt).getTime(),
  };
}

export async function fetchTodos(signal?: AbortSignal): Promise<Todo[]> {
  const response = await authFetch(API_URLS.todos, { signal, cache: 'no-store' });
  await ensureApiSuccess(response, 'todo.manage');
  const data: TodoDto[] = await response.json();
  return data.map(mapTodo);
}

export async function createTodo(payload: TodoPayload): Promise<{ id: number; assignee?: string | null }> {
  const response = await authFetch(API_URLS.todos, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await ensureApiSuccess(response, 'todo.manage');
  return response.json();
}

export async function updateTodo(todoId: number, payload: TodoPayload): Promise<void> {
  const response = await authFetch(API_URLS.todo(todoId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  await ensureApiSuccess(response, 'todo.manage');
}

export async function deleteTodoById(todoId: number): Promise<void> {
  const response = await authFetch(API_URLS.todo(todoId), { method: 'DELETE' });
  await ensureApiSuccess(response, 'todo.manage');
}

export async function fetchSubTodos(todoId: number, signal?: AbortSignal): Promise<SubTodo[]> {
  const response = await authFetch(`${API_URLS.todos}/${todoId}/subtasks`, { signal, cache: 'no-store' });
  await ensureApiSuccess(response, 'todo.manage');
  const data: SubTodoDto[] = await response.json();
  return data.map(mapSubTodo);
}

export async function createSubTodo(todoId: number, title: string): Promise<{ id: number }> {
  const response = await authFetch(`${API_URLS.todos}/${todoId}/subtasks`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title }),
  });
  await ensureApiSuccess(response, 'todo.manage');
  return response.json();
}

export async function updateSubTodo(todoId: number, subTodoId: number, isCompleted: boolean): Promise<void> {
  const response = await authFetch(`${API_URLS.todos}/${todoId}/subtasks/${subTodoId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ isCompleted }),
  });
  await ensureApiSuccess(response, 'todo.manage');
}

export async function deleteSubTodoById(todoId: number, subTodoId: number): Promise<void> {
  const response = await authFetch(`${API_URLS.todos}/${todoId}/subtasks/${subTodoId}`, { method: 'DELETE' });
  await ensureApiSuccess(response, 'todo.manage');
}
