import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import type { Todo } from '../types';

/** Opens the task named by `?todoId=` once the list is loaded, then removes the parameter. `onOpen` must be stable. */
export function useTodoDeepLink({
  todos,
  isReady,
  onOpen,
}: {
  todos: Todo[];
  isReady: boolean;
  onOpen: (todoId: number) => void;
}) {
  const { t } = useI18n();
  const { addNotification } = useNotification();
  const [searchParams, setSearchParams] = useSearchParams();
  React.useEffect(() => {
    const requestedTodoId = Number(searchParams.get('todoId'));
    if (!requestedTodoId || !isReady) return;
    if (todos.some(todo => todo.id === requestedTodoId)) onOpen(requestedTodoId);
    else addNotification(t('todosWave.unavailable'), 'warning');
    const next = new URLSearchParams(searchParams);
    next.delete('todoId');
    setSearchParams?.(next, { replace: true });
  }, [searchParams, todos, isReady, setSearchParams, addNotification, t, onOpen]);
}
