import type { Status, Todo, TodoPayload } from '../types';

export const joinTags = (tags: string[]) => tags.join(', ') || null;

/** The update endpoint replaces the whole record, so a status change repeats the other fields. */
export function statusChangePayload(todo: Todo, status: Status): TodoPayload {
  return {
    title: todo.title,
    description: todo.description ?? null,
    priority: todo.priority,
    status,
    dueDate: todo.dueDate ?? null,
    tags: joinTags(todo.tags),
    assignee: todo.assignee ?? null,
  };
}

/** The server sets the completion time; until the list is read again only an existing one is kept. */
export function withStatus(todo: Todo, status: Status): Todo {
  return { ...todo, status, completedAt: status === 'done' ? todo.completedAt : undefined };
}
