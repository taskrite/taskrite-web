import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { createSubTodo, createTodo, mergeTodoCreated, type Status, type SubTodo, type Todo } from '@/features/todos';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import type { TodoEditorValues } from '../types';
import { joinTags } from '../utils/todoPayload';
import type { Surfaces } from './useOpenSurfaces';
import type { TodoAccess } from './useTodoAccess';
import type { TodoChecklists } from './useTodoChecklists';
import type { TodoList } from './useTodoList';

type CreationInput = {
  access: TodoAccess;
  list: Pick<TodoList, 'setTodos' | 'noteChange' | 'loadTodos'>;
  surfaces: Surfaces;
  /** Whether the current filters hide the new task, which is then mentioned to the user. */
  isHidden: (todo: Todo) => boolean;
};

/** Creates a task and its checklist from the editor dialog. Request errors are thrown to the dialog. */
export function useTodoCreation({
  access,
  list,
  surfaces,
  isHidden,
  setItems,
}: CreationInput & Pick<TodoChecklists, 'setItems'>) {
  const { t } = useI18n();
  const { addNotification } = useNotification();

  return async (values: TodoEditorValues, itemTitles: string[]) => {
    const isCurrent = access.capture();
    const title = values.title.trim();
    const description = values.description.trim();
    const { id, assignee } = await createTodo({
      title,
      description: description || null,
      priority: values.priority,
      status: values.status,
      dueDate: values.dueDate || null,
      tags: joinTags(values.tags),
    });
    if (!isCurrent()) return;
    list.noteChange();

    const items: SubTodo[] = [];
    let failed = 0;
    for (const itemTitle of itemTitles) {
      try {
        const { id: itemId } = await createSubTodo(id, itemTitle);
        items.push({ id: itemId, todoId: id, title: itemTitle, isCompleted: false, createdAt: Date.now() });
      } catch {
        failed += 1;
      }
      if (!isCurrent()) return;
    }

    const todo: Todo = {
      id,
      title,
      description: description || undefined,
      priority: values.priority,
      status: values.status,
      dueDate: values.dueDate || undefined,
      tags: values.tags,
      assignee: assignee ?? undefined,
      createdAt: Date.now(),
      checklistTotal: items.length,
      checklistCompleted: 0,
    };
    list.setTodos(prev => mergeTodoCreated(prev, todo));
    if (itemTitles.length) setItems(id, items);
    surfaces.show({ editor: null });
    addNotification(t('todos.newTask.createSuccess'), 'success');
    if (failed)
      addNotification(t('todosRedesign.editor.checklistPartial', { failed, total: itemTitles.length }), 'warning');
    if (isHidden(todo)) addNotification(t('todosWave.createdWithFilters'), 'warning');
    if (values.status === 'done') await list.loadTodos(true);
  };
}

/** The one-line form at the bottom of a board column. */
export function useQuickCreate({ access, list, surfaces, isHidden }: CreationInput) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const [saving, setSaving] = React.useState(false);
  const savingRef = React.useRef(false);
  const { quickCreateStatus: status, quickCreateTitle: title } = surfaces.open;
  const cancel = () => surfaces.show({ quickCreateStatus: null, quickCreateTitle: '' });

  const submit = async (columnStatus: Status) => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle || savingRef.current) return;
    const isCurrent = access.capture();
    savingRef.current = true;
    setSaving(true);
    try {
      const { id, assignee } = await createTodo({
        title: trimmedTitle,
        description: null,
        priority: 'medium',
        status: columnStatus,
        dueDate: null,
        tags: null,
      });
      if (!isCurrent()) return;
      list.noteChange();
      const todo: Todo = {
        id,
        title: trimmedTitle,
        priority: 'medium',
        status: columnStatus,
        tags: [],
        assignee: assignee ?? undefined,
        createdAt: Date.now(),
        checklistTotal: 0,
        checklistCompleted: 0,
      };
      list.setTodos(prev => mergeTodoCreated(prev, todo));
      cancel();
      addNotification(t('todos.newTask.createSuccess'), 'success');
      if (isHidden(todo)) addNotification(t('todosWave.createdWithFilters'), 'warning');
      if (columnStatus === 'done') await list.loadTodos(true);
    } catch (error) {
      if (isCurrent()) addNotification(getApiErrorMessage(error, { locale, operation: 'todo.manage' }), 'error');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return {
    status,
    title,
    saving,
    start: (columnStatus: Status) => surfaces.show({ quickCreateStatus: columnStatus, quickCreateTitle: '' }),
    changeTitle: (value: string) => surfaces.show({ quickCreateTitle: value }),
    cancel,
    submit,
  };
}

export type QuickCreate = ReturnType<typeof useQuickCreate>;
