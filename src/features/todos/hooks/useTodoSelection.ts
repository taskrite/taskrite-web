import React from 'react';
import type { Todo } from '../types';
import type { TodoAccess } from './useTodoAccess';
import type { Surfaces } from './useOpenSurfaces';
import type { TodoChecklists } from './useTodoChecklists';

export type DetailTab = 'overview' | 'checklist' | 'history';

/** The task shown in the detail panel: its tab, checklist draft and where focus goes on open and close. */
export function useTodoSelection({
  todos,
  access,
  surfaces,
  checklists,
  workspaceRef,
}: {
  todos: Todo[];
  access: TodoAccess;
  surfaces: Surfaces;
  checklists: Pick<TodoChecklists, 'openTodoId' | 'load' | 'clearStatus'>;
  workspaceRef: React.RefObject<HTMLElement | null>;
}) {
  const { selectedId } = surfaces.open;
  const { openTodoId, load, clearStatus } = checklists;
  const selectedTodo = selectedId === null ? null : (todos.find(todo => todo.id === selectedId) ?? null);
  const [activeTab, setActiveTab] = React.useState<DetailTab>('overview');
  const [itemDraft, setItemDraft] = React.useState('');
  const titleRef = React.useRef<HTMLHeadingElement>(null);

  React.useEffect(() => {
    if (!selectedTodo) {
      openTodoId.current = null;
      setItemDraft('');
      clearStatus();
      setActiveTab('overview');
      return;
    }
    if (openTodoId.current !== selectedTodo.id) {
      openTodoId.current = selectedTodo.id;
      setItemDraft('');
      setActiveTab('overview');
      requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    }
    void load(selectedTodo.id);
  }, [load, selectedTodo, openTodoId, clearStatus]);

  /** Closes the panel and returns focus to the control that opened it. */
  const close = (todoId: number) => {
    const isCurrent = access.capture();
    surfaces.show({ selectedId: null });
    requestAnimationFrame(() => {
      if (!isCurrent() || openTodoId.current !== null) return;
      const target =
        workspaceRef.current?.querySelector<HTMLElement>(`[data-todo-detail-trigger="${todoId}"]`) ??
        workspaceRef.current?.querySelector<HTMLInputElement>('input[type="search"]');
      target?.focus();
    });
  };

  return { selectedTodo, activeTab, setActiveTab, itemDraft, setItemDraft, titleRef, close };
}
