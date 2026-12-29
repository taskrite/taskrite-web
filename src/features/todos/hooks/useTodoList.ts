import React from 'react';
import { useLatestRequest } from '@/hooks/useAsyncScope';
import { fetchTodos, type Todo } from '@/features/todos';
import type { TodoAccess } from './useTodoAccess';

/**
 * Loads the task list and keeps local writes and slow reads from overwriting each other.
 * `onAccessDenied` must be stable.
 */
export function useTodoList({
  access,
  userId,
  onAccessDenied,
}: {
  access: TodoAccess;
  userId: number | null | undefined;
  onAccessDenied: () => void;
}) {
  const { begin } = useLatestRequest(access.scope);
  const [todos, setTodos] = React.useState<Todo[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState(false);
  const [loadDenied, setLoadDenied] = React.useState(false);
  const version = React.useRef(0);
  const writingIds = React.useRef(new Set<number>());

  const loadTodos = React.useCallback(
    async (silent = false) => {
      if (!userId) {
        setTodos([]);
        setIsLoading(false);
        return;
      }
      const request = begin();
      const versionAtStart = version.current;
      if (!silent) setIsLoading(true);
      setLoadError(false);
      try {
        const next = await fetchTodos(request.signal);
        if (!request.isCurrent()) return;
        if (versionAtStart !== version.current) {
          void loadTodos(silent);
          return;
        }
        access.grant();
        setLoadDenied(false);
        setTodos(next);
      } catch (error) {
        if (!request.isCurrent()) return;
        const status = (error as { status?: number })?.status;
        if (status === 401 || status === 403) {
          access.deny();
          onAccessDenied();
          setTodos([]);
          setLoadDenied(true);
        }
        setLoadError(true);
      } finally {
        if (request.isCurrent()) setIsLoading(false);
      }
    },
    [userId, begin, access, onAccessDenied],
  );

  React.useEffect(() => {
    void loadTodos();
  }, [loadTodos]);

  const guards = React.useMemo(
    () => ({
      /** The list changed on the server: a read that is already running will be repeated. */
      noteChange: () => {
        version.current += 1;
      },
      /** One write at a time per task. Returns false while another one is running. */
      beginWrite: (todoId: number) => {
        if (writingIds.current.has(todoId)) return false;
        writingIds.current.add(todoId);
        return true;
      },
      endWrite: (todoId: number) => {
        writingIds.current.delete(todoId);
      },
    }),
    [],
  );

  return { todos, setTodos, isLoading, loadError, loadDenied, loadTodos, ...guards };
}

export type TodoList = ReturnType<typeof useTodoList>;
