import React from 'react';
import { translate } from '@/i18n';
import { createTask } from '@/features/task-management/api/taskApi';
import { getTaskApiErrorMessage } from '@/features/task-management/api/apiResult';

type QuickAddColumn = { id: number; status: string; isDefault?: boolean };

/** The column a new backlog item starts in: the default to-do column, any to-do column, or the first one. */
export function quickAddColumnId(columns: QuickAddColumn[]): number | null {
  return (
    (
      columns.find(column => column.isDefault && column.status === 'todo') ??
      columns.find(column => column.status === 'todo') ??
      columns[0]
    )?.id ?? null
  );
}

/**
 * A one-line "add an item" field at the end of a backlog or sprint section, so a Product Owner can capture
 * work while ordering the backlog. Enter adds the item and keeps the field open for the next one.
 */
export function BacklogQuickAdd({
  productId,
  sprintId,
  columns,
  locale,
  sectionLabel,
  onCreated,
}: {
  productId: number;
  sprintId: number | null;
  columns: QuickAddColumn[];
  locale: string;
  sectionLabel: string;
  onCreated: () => void;
}) {
  const t = (key: string, values?: Record<string, string | number>) =>
    translate(locale, `backlogQuickAdd.${key}`, values);
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const inputRef = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = title.trim();
    if (!value || saving) return;
    setSaving(true);
    setError(null);
    try {
      await createTask({
        productId,
        title: value,
        description: '',
        productColumnId: quickAddColumnId(columns),
        priority: 'medium',
        assignee: '',
        assigneeId: null,
        assigneePrincipalId: null,
        dueDate: null,
        tags: [],
        sprintIds: sprintId ? [sprintId] : [],
        storyPoints: null,
        taskType: 'task',
        parentTaskId: null,
      });
      setTitle('');
      onCreated();
      inputRef.current?.focus();
    } catch (caught) {
      setError(getTaskApiErrorMessage(caught, t('failed'), locale));
    } finally {
      setSaving(false);
    }
  };

  if (!open)
    return (
      <div className="backlog-quick-add">
        <button type="button" className="backlog-quick-add-trigger" onClick={() => setOpen(true)}>
          + {t('add')}
        </button>
      </div>
    );

  return (
    <form className="backlog-quick-add" onSubmit={event => void submit(event)}>
      <label className="sr-only" htmlFor={`backlog-quick-add-${sprintId ?? 'backlog'}`}>
        {t('label', { section: sectionLabel })}
      </label>
      <input
        id={`backlog-quick-add-${sprintId ?? 'backlog'}`}
        ref={inputRef}
        value={title}
        maxLength={200}
        disabled={saving}
        placeholder={t('placeholder')}
        onChange={event => setTitle(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.stopPropagation();
            setTitle('');
            setError(null);
            setOpen(false);
          }
        }}
      />
      <button type="submit" disabled={saving || !title.trim()} className="backlog-action is-primary">
        {saving ? t('saving') : t('submit')}
      </button>
      <button
        type="button"
        className="backlog-action"
        onClick={() => {
          setTitle('');
          setError(null);
          setOpen(false);
        }}
      >
        {t('cancel')}
      </button>
      <span className="backlog-quick-add-hint">{t('hint')}</span>
      {error && (
        <p role="alert" className="backlog-quick-add-error">
          {error}
        </p>
      )}
    </form>
  );
}
