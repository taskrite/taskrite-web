import React from 'react';
import type { Todo } from '../types';
import type { TodoAccess } from './useTodoAccess';
import type { TodoChecklists } from './useTodoChecklists';

const PARALLEL_READS = 4;

/** Reads the checklists of visible tasks that the list endpoint sent without a checklist summary. */
export function useChecklistPrefetch({
  access,
  checklists,
  displayedTodos,
  isLoading,
}: {
  access: TodoAccess;
  checklists: Pick<TodoChecklists, 'itemsByTodo' | 'fetchItems' | 'setItemsIfUnknown' | 'wasRequested'>;
  displayedTodos: Todo[];
  isLoading: boolean;
}) {
  const { itemsByTodo, fetchItems, setItemsIfUnknown, wasRequested } = checklists;
  React.useEffect(() => {
    if (isLoading || !displayedTodos.length) return;
    const isCurrent = access.capture();
    const queue = displayedTodos.filter(
      todo => todo.checklistTotal == null && !(todo.id in itemsByTodo) && !wasRequested(todo.id),
    );
    let cancelled = false;
    const worker = async () => {
      while (!cancelled && queue.length) {
        const todo = queue.shift()!;
        try {
          const items = await fetchItems(todo.id);
          if (isCurrent()) setItemsIfUnknown(todo.id, items);
        } catch {
          /* Opening the checklist offers a retry. */
        }
      }
    };
    void Promise.all(Array.from({ length: Math.min(PARALLEL_READS, queue.length) }, worker));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- itemsByTodo only filters the queue; depending on it would restart the prefetch on every result
  }, [isLoading, displayedTodos, fetchItems, setItemsIfUnknown, wasRequested, access]);
}
