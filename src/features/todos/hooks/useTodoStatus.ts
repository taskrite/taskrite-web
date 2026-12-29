import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { updateTodo, type Status, type SubTodo, type Todo } from '@/features/todos';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { statusChangePayload, withStatus } from '../utils/todoPayload';
import type { Surfaces } from './useOpenSurfaces';
import type { TodoAccess } from './useTodoAccess';
import type { TodoChecklists } from './useTodoChecklists';
import type { TodoList } from './useTodoList';

type SaveOptions = { successMessage: string; onSaved?: () => void };

/** Status changes from buttons and board moves. Completing a task with open checklist items asks the user first. */
export function useTodoStatus({
  access,
  list,
  checklists,
  surfaces,
  placeTodo,
}: {
  access: TodoAccess;
  list: TodoList;
  checklists: Pick<TodoChecklists, 'itemsByTodo' | 'fetchItems' | 'setItems'>;
  surfaces: Surfaces;
  placeTodo: (todoId: number, status: Status, beforeTodoId: number | null) => void;
}) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const [pendingIds, setPendingIds] = React.useState<Set<number>>(() => new Set());

  const notifyFailure = (error: unknown) =>
    addNotification(getApiErrorMessage(error, { locale, operation: 'todo.manage' }), 'error');

  const whileLocked = async (todoId: number, change: () => Promise<void>) => {
    if (!list.beginWrite(todoId)) return;
    setPendingIds(prev => new Set(prev).add(todoId));
    try {
      await change();
    } finally {
      list.endWrite(todoId);
      setPendingIds(prev => {
        const next = new Set(prev);
        next.delete(todoId);
        return next;
      });
    }
  };

  /** Null when the items could not be read or access changed while reading. */
  const readChecklist = async (todoId: number): Promise<SubTodo[] | null> => {
    const isCurrent = access.capture();
    try {
      const items = await checklists.fetchItems(todoId);
      if (!isCurrent()) return null;
      checklists.setItems(todoId, items);
      return items;
    } catch (error) {
      if (isCurrent()) notifyFailure(error);
      return null;
    }
  };

  /** False when completion has to wait; the user is asked if items are still open. */
  const mayComplete = (todo: Todo, items: SubTodo[] | null) => {
    if (!items) return false;
    const incompleteCount = items.filter(item => !item.isCompleted).length;
    if (!incompleteCount) return true;
    surfaces.show({
      pendingCompletion: {
        todoId: todo.id,
        title: todo.title || t('todos.enterprise.fallbackTaskTitle'),
        incompleteCount,
        totalCount: items.length,
      },
    });
    return false;
  };

  const saveStatus = async (todo: Todo, status: Status, { successMessage, onSaved }: SaveOptions) => {
    const isCurrent = access.capture();
    try {
      await updateTodo(todo.id, statusChangePayload(todo, status));
      if (!isCurrent()) return;
      list.noteChange();
      list.setTodos(prev => prev.map(item => (item.id === todo.id ? withStatus(item, status) : item)));
      onSaved?.();
      addNotification(successMessage, 'success');
      if (status === 'done') await list.loadTodos(true);
    } catch (error) {
      if (isCurrent()) notifyFailure(error);
    }
  };

  const changeStatus = (todoId: number, status: Status, { confirmed = false }: { confirmed?: boolean } = {}) =>
    whileLocked(todoId, async () => {
      const todo = list.todos.find(item => item.id === todoId);
      if (!todo || todo.status === status) return;
      if (status === 'done' && !confirmed) {
        const items = checklists.itemsByTodo[todoId] ?? (await readChecklist(todoId));
        if (!mayComplete(todo, items)) return;
      }
      await saveStatus(todo, status, { successMessage: t('todosWave.statusSaved') });
    });

  const moveTodo = (todoId: number, status: Status, beforeTodoId: number | null = null) =>
    whileLocked(todoId, async () => {
      const todo = list.todos.find(item => item.id === todoId);
      if (!todo || beforeTodoId === todoId) return;
      if (todo.status === status) {
        placeTodo(todoId, status, beforeTodoId);
        return;
      }
      if (status === 'done') {
        const items = checklists.itemsByTodo[todoId] ?? (await readChecklist(todoId));
        if (!mayComplete(todo, items)) return;
      }
      await saveStatus(todo, status, {
        successMessage: t('todos.productivity.moveSuccess'),
        onSaved: () => {
          placeTodo(todoId, status, beforeTodoId);
          surfaces.show({ undoMove: { id: todoId, status: todo.status } });
        },
      });
    });

  const undoLastMove = async () => {
    const { undoMove } = surfaces.open;
    if (!undoMove) return;
    surfaces.show({ undoMove: null });
    await moveTodo(undoMove.id, undoMove.status);
    // Undoing is itself a move, which would offer another undo.
    surfaces.show({ undoMove: null });
  };

  return { pendingIds, changeStatus, moveTodo, undoLastMove };
}
