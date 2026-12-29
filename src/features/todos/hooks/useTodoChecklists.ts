import React from 'react';
import {
  createSubTodo,
  deleteSubTodoById,
  fetchSubTodos,
  mergeSubTodoCreated,
  removeSubTodo,
  updateSubTodo,
  type SubTodo,
} from '@/features/todos';
import type { TodoAccess } from './useTodoAccess';

/** Checklist items per task. `loading`, `failed` and `saving` describe the task that is open in the detail panel. */
export function useTodoChecklists(access: TodoAccess) {
  const [itemsByTodo, setItemsByTodo] = React.useState<Record<number, SubTodo[]>>({});
  const [loading, setLoading] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const openTodoId = React.useRef<number | null>(null);
  const savingIds = React.useRef(new Set<number>());
  const controllers = React.useRef(new Set<AbortController>());
  const requests = React.useRef(new Map<number, Promise<SubTodo[]>>());
  const requestedIds = React.useRef(new Set<number>());

  React.useEffect(() => {
    const running = controllers.current;
    return () => running.forEach(controller => controller.abort());
  }, []);

  /** Simultaneous reads of one checklist share a request. */
  const fetchItems = React.useCallback((todoId: number) => {
    const existing = requests.current.get(todoId);
    if (existing) return existing;
    requestedIds.current.add(todoId);
    const controller = new AbortController();
    controllers.current.add(controller);
    const request = fetchSubTodos(todoId, controller.signal).finally(() => {
      if (requests.current.get(todoId) === request) requests.current.delete(todoId);
      controllers.current.delete(controller);
    });
    requests.current.set(todoId, request);
    return request;
  }, []);

  const store = React.useMemo(
    () => ({
      setItems: (todoId: number, items: SubTodo[]) => setItemsByTodo(prev => ({ ...prev, [todoId]: items })),
      setItemsIfUnknown: (todoId: number, items: SubTodo[]) =>
        setItemsByTodo(prev => (todoId in prev ? prev : { ...prev, [todoId]: items })),
      forget: (todoId: number) =>
        setItemsByTodo(prev => {
          const next = { ...prev };
          delete next[todoId];
          return next;
        }),
      wasRequested: (todoId: number) => requestedIds.current.has(todoId),
      clearStatus: () => {
        setFailed(false);
        setLoading(false);
      },
      reset: () => {
        controllers.current.forEach(controller => controller.abort());
        requests.current.clear();
        requestedIds.current.clear();
        setItemsByTodo({});
      },
    }),
    [],
  );

  const load = React.useCallback(
    async (todoId: number, force = false) => {
      if (!force && todoId in itemsByTodo) return;
      const isCurrent = access.capture();
      setLoading(true);
      setFailed(false);
      try {
        const items = await fetchItems(todoId);
        if (isCurrent()) store.setItems(todoId, items);
      } catch {
        if (isCurrent() && openTodoId.current === todoId) setFailed(true);
      } finally {
        if (isCurrent() && openTodoId.current === todoId) setLoading(false);
      }
    },
    [itemsByTodo, fetchItems, access, store],
  );

  /** One checklist write at a time per task. Resolves to whether the write reached the page. */
  const save = async (
    todoId: number,
    write: (isCurrent: () => boolean) => Promise<boolean>,
    undo?: () => void,
  ): Promise<boolean> => {
    if (savingIds.current.has(todoId)) return false;
    const isCurrent = access.capture();
    savingIds.current.add(todoId);
    setSaving(true);
    setFailed(false);
    try {
      return await write(isCurrent);
    } catch {
      if (isCurrent()) {
        undo?.();
        setFailed(true);
      }
      return false;
    } finally {
      savingIds.current.delete(todoId);
      setSaving(false);
    }
  };

  const addItem = async (todoId: number, rawTitle: string) => {
    const title = rawTitle.trim();
    if (!title || loading || !(todoId in itemsByTodo)) return false;
    return save(todoId, async isCurrent => {
      const { id } = await createSubTodo(todoId, title);
      if (!isCurrent()) return false;
      setItemsByTodo(prev =>
        mergeSubTodoCreated(prev, { id, todoId, title, isCompleted: false, createdAt: Date.now() }),
      );
      return true;
    });
  };

  const toggleItem = async (todoId: number, itemId: number, isCompleted: boolean) => {
    const original = itemsByTodo[todoId]?.find(item => item.id === itemId);
    if (!original) return;
    const replaceItem = (change: (item: SubTodo) => SubTodo) =>
      setItemsByTodo(prev => ({
        ...prev,
        [todoId]: (prev[todoId] || []).map(item => (item.id === itemId ? change(item) : item)),
      }));
    await save(
      todoId,
      async () => {
        replaceItem(item => ({ ...item, isCompleted }));
        await updateSubTodo(todoId, itemId, isCompleted);
        return true;
      },
      () => replaceItem(() => original),
    );
  };

  const deleteItem = async (todoId: number, itemId: number) => {
    await save(todoId, async isCurrent => {
      await deleteSubTodoById(todoId, itemId);
      if (!isCurrent()) return false;
      setItemsByTodo(prev => removeSubTodo(prev, todoId, itemId));
      return true;
    });
  };

  return {
    itemsByTodo,
    loading,
    failed,
    saving,
    openTodoId,
    fetchItems,
    load,
    addItem,
    toggleItem,
    deleteItem,
    ...store,
  };
}

export type TodoChecklists = ReturnType<typeof useTodoChecklists>;
