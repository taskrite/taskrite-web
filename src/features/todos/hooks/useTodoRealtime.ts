import React from 'react';
import { useChatHub } from '@/context/ChatHubContext';
import {
  mergeTodoCreated,
  mergeTodoUpdated,
  normalizeRealtimeSubTodo,
  normalizeRealtimeTodo,
  removeTodo,
} from '@/features/todos';
import { field } from '@/lib/api/payload';
import type { TodoAccess } from './useTodoAccess';
import type { TodoChecklists } from './useTodoChecklists';
import type { TodoList } from './useTodoList';

/** Applies task changes made in other tabs or on other devices. `onDeleted` must be stable. */
export function useTodoRealtime({
  access,
  userId,
  list,
  checklists,
  onDeleted,
}: {
  access: TodoAccess;
  userId: number | null | undefined;
  list: Pick<TodoList, 'setTodos' | 'noteChange' | 'loadTodos'>;
  checklists: Pick<TodoChecklists, 'fetchItems' | 'setItems' | 'forget'>;
  onDeleted: (todoId: number) => void;
}) {
  const { connection, isConnected } = useChatHub();
  const { setTodos, noteChange, loadTodos } = list;
  const { fetchItems, setItems, forget } = checklists;
  const hasSubscribed = React.useRef(false);

  React.useEffect(() => {
    if (!connection || !isConnected || !userId) return;
    const isCurrent = access.captureListener();

    const reloadChecklist = (todoId: number) => {
      const isReadCurrent = access.capture();
      void fetchItems(todoId)
        .then(items => {
          if (isReadCurrent()) setItems(todoId, items);
        })
        .catch(() => {});
    };
    const onChecklistItemSaved = (raw: unknown) => {
      const incoming = normalizeRealtimeSubTodo(raw);
      if (incoming && isCurrent()) reloadChecklist(incoming.todoId);
    };

    const handlers: Record<string, (raw: unknown) => void> = {
      TodoCreated: raw => {
        const incoming = normalizeRealtimeTodo(raw);
        if (!incoming || !isCurrent()) return;
        noteChange();
        setTodos(prev => mergeTodoCreated(prev, incoming));
      },
      TodoUpdated: raw => {
        const incoming = normalizeRealtimeTodo(raw);
        if (!incoming || !isCurrent()) return;
        noteChange();
        setTodos(prev => mergeTodoUpdated(prev, incoming));
      },
      TodoDeleted: raw => {
        // Sent as { id } / { todoId } or as the bare id.
        const id = Number(field(raw, 'id', 'todoId') ?? raw);
        if (!id || !isCurrent()) return;
        noteChange();
        setTodos(prev => removeTodo(prev, id));
        onDeleted(id);
        forget(id);
      },
      TodoSubTaskAdded: onChecklistItemSaved,
      TodoSubTaskUpdated: onChecklistItemSaved,
      TodoSubTaskDeleted: raw => {
        // The hub may send camelCase or PascalCase ids.
        const todoId = Number(field(raw, 'todoId', 'TodoId') ?? 0);
        const itemId = Number(field(raw, 'subId', 'SubId', 'subTodoId', 'SubTodoId') ?? 0);
        if (todoId && itemId && isCurrent()) reloadChecklist(todoId);
      },
    };
    const subscriptions = Object.entries(handlers);
    subscriptions.forEach(([event, handler]) => connection.on(event, handler));

    // Events sent while the connection was down are lost, so every subscription after the first reads the list again.
    if (hasSubscribed.current) void loadTodos(true);
    hasSubscribed.current = true;

    return () => subscriptions.forEach(([event, handler]) => connection.off(event, handler));
  }, [
    connection,
    isConnected,
    userId,
    access,
    setTodos,
    noteChange,
    loadTodos,
    fetchItems,
    setItems,
    forget,
    onDeleted,
  ]);
}
