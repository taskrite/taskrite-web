import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { updateTodo } from '@/features/todos';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import type { TodoEditorValues } from '../types';
import { dueDateInputValue } from '../utils/productivityModel';
import { joinTags } from '../utils/todoPayload';
import type { Surfaces } from './useOpenSurfaces';
import type { TodoAccess } from './useTodoAccess';
import type { TodoList } from './useTodoList';

const EMPTY_VALUES: TodoEditorValues = {
  title: '',
  description: '',
  priority: 'medium',
  status: 'todo',
  tags: [],
  dueDate: '',
};

/** State of the create/edit dialog. `create` performs the creation and throws when the request fails. */
export function useTodoEditor({
  access,
  list,
  surfaces,
  create,
}: {
  access: TodoAccess;
  list: TodoList;
  surfaces: Surfaces;
  create: (values: TodoEditorValues, itemTitles: string[]) => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const creatingRef = React.useRef(false);
  const { show } = surfaces;
  const { editor } = surfaces.open;
  const editedTodo = editor?.mode === 'edit' ? list.todos.find(todo => todo.id === editor.id) : undefined;

  const initialValues = React.useMemo<TodoEditorValues>(
    () =>
      editedTodo
        ? {
            title: editedTodo.title,
            description: editedTodo.description ?? '',
            priority: editedTodo.priority,
            status: editedTodo.status,
            tags: editedTodo.tags,
            dueDate: dueDateInputValue(editedTodo.dueDate),
          }
        : EMPTY_VALUES,
    // Captured when the dialog opens; realtime updates to the same record must not reset the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editor],
  );

  React.useEffect(() => {
    // The task was deleted elsewhere.
    if (editor?.mode === 'edit' && !editedTodo && !busy) show({ editor: null });
  }, [editor, editedTodo, busy, show]);

  const openCreate = () => {
    setError('');
    show({ editor: { mode: 'create' } });
  };
  const openEdit = (todoId: number) => {
    setError('');
    show({ editor: { mode: 'edit', id: todoId } });
  };

  const submitCreate = async (values: TodoEditorValues, itemTitles: string[]) => {
    if (creatingRef.current) return;
    const isCurrent = access.capture();
    creatingRef.current = true;
    setError('');
    setBusy(true);
    try {
      await create(values, itemTitles);
    } catch (requestError) {
      if (isCurrent()) setError(getApiErrorMessage(requestError, { locale, operation: 'todo.manage' }));
    } finally {
      creatingRef.current = false;
      setBusy(false);
    }
  };

  const submitEdit = async (values: TodoEditorValues) => {
    if (!editedTodo || !list.beginWrite(editedTodo.id)) return;
    const isCurrent = access.capture();
    const title = values.title.trim();
    const description = values.description.trim() || undefined;
    setError('');
    setBusy(true);
    try {
      await updateTodo(editedTodo.id, {
        title,
        description: description ?? null,
        priority: values.priority,
        status: values.status,
        dueDate: values.dueDate || null,
        tags: joinTags(values.tags),
        assignee: editedTodo.assignee ?? null,
      });
      if (!isCurrent()) return;
      list.noteChange();
      list.setTodos(prev =>
        prev.map(todo =>
          todo.id === editedTodo.id
            ? {
                ...todo,
                title,
                description,
                priority: values.priority,
                status: values.status,
                dueDate: values.dueDate || undefined,
                tags: values.tags,
                completedAt: values.status === 'done' ? todo.completedAt : undefined,
              }
            : todo,
        ),
      );
      show({ editor: null });
      addNotification(t('todos.detail.updateSuccess'), 'success');
      if (values.status === 'done' && editedTodo.status !== 'done') await list.loadTodos(true);
    } catch (requestError) {
      if (isCurrent()) setError(getApiErrorMessage(requestError, { locale, operation: 'todo.manage' }));
    } finally {
      list.endWrite(editedTodo.id);
      setBusy(false);
    }
  };

  return { target: editor, editedTodo, initialValues, busy, error, openCreate, openEdit, submitCreate, submitEdit };
}
