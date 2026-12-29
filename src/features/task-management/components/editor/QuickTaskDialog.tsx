import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { translate } from '@/i18n';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { useNotification } from '@/context/NotificationContext';
import { createTask } from '../../api/taskApi';
import { getTaskApiErrorMessage } from '../../api/apiResult';
import { createTaskHref } from '../../utils/editor/createTaskIntent';
import { resolveDefaultTaskColumn } from '../../utils/editor/quickCreateTask';
import { fetchSprintsForProduct, type SprintItem } from '../../api/taskData';
import { priorityLabel, TASK_PRIORITIES, type TaskPriorityLevel } from '../../utils/planning/taskPlanning';
import { useProductColumns } from '../../hooks/useProductColumns';

type Destination = 'sprint' | 'backlog';

/**
 * Creates a task from any page without leaving it: title, priority and sprint/backlog only.
 * Everything else (assignee, estimate, description…) stays in the full form, one click away.
 */
export function QuickTaskDialog({
  productId,
  locale,
  onClose,
}: {
  productId: number;
  locale: string;
  onClose: () => void;
}) {
  const t = (key: string, params?: Record<string, string | number>) => translate(locale, `quickTask.${key}`, params);
  const navigate = useNavigate();
  const { addNotification } = useNotification();
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const titleRef = React.useRef<HTMLInputElement>(null);
  const { columns, columnLoadState: columnState } = useProductColumns(productId);
  const [activeSprint, setActiveSprint] = React.useState<SprintItem | null>(null);
  const [title, setTitle] = React.useState('');
  const [priority, setPriority] = React.useState<TaskPriorityLevel>('medium');
  const [destination, setDestination] = React.useState<Destination>('sprint');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [titleMissing, setTitleMissing] = React.useState(false);
  useDialogFocus(true, dialogRef, onClose);

  React.useEffect(() => {
    let alive = true;
    fetchSprintsForProduct(productId, { pageSize: 50 })
      .then(page => {
        if (alive) setActiveSprint(page.items.find(sprint => sprint.status === 'active') ?? null);
      })
      .catch(() => {
        if (alive) setActiveSprint(null);
      });
    return () => {
      alive = false;
    };
  }, [productId]);

  const column = resolveDefaultTaskColumn(columns);
  const columnsReady = columnState === 'ready';
  const useSprint = destination === 'sprint' && activeSprint !== null;

  const openFullForm = () => {
    onClose();
    const draft = title.trim() ? { taskDraft: { title: title.trim(), description: '' } } : undefined;
    navigate(createTaskHref(productId), draft ? { state: draft } : undefined);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setTitleMissing(true);
      titleRef.current?.focus();
      return;
    }
    if (!column) {
      setError(t(columnsReady ? 'noColumns' : 'columnsFailed'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await createTask({
        productId,
        title: trimmed,
        description: '',
        productColumnId: column.id,
        priority,
        assignee: '',
        assigneeId: null,
        assigneePrincipalId: null,
        dueDate: null,
        tags: [],
        sprintIds: useSprint && activeSprint ? [activeSprint.id] : [],
        storyPoints: null,
      });
      const id = created?.id ?? created?.Id;
      onClose();
      addNotification(
        t('created', { title: trimmed }),
        'success',
        8000,
        undefined,
        id ? t('openTask') : undefined,
        id ? () => navigate(`/crm/products/${productId}/tasks/${id}`) : null,
      );
    } catch (caught) {
      setSaving(false);
      setError(getTaskApiErrorMessage(caught, t('failed'), locale));
    }
  };

  const fieldClass =
    'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
  const labelClass = 'mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300';

  return createPortal(
    <div
      role="presentation"
      className="fixed inset-0 z-[1200] flex items-start justify-center bg-slate-950/40 px-4 pt-[12vh]"
      onMouseDown={event => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-task-title"
        tabIndex={-1}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-950"
      >
        <form onSubmit={event => void submit(event)} noValidate>
          <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
            <h2 id="quick-task-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t('heading')}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{t('subtitle')}</p>
          </div>
          <div className="grid gap-4 px-5 py-4">
            <div>
              <label htmlFor="quick-task-name" className={labelClass}>
                {t('titleLabel')}
              </label>
              <input
                id="quick-task-name"
                ref={titleRef}
                autoFocus
                maxLength={200}
                value={title}
                placeholder={t('titlePlaceholder')}
                aria-invalid={titleMissing || undefined}
                aria-describedby={titleMissing ? 'quick-task-name-error' : undefined}
                onChange={event => {
                  setTitle(event.target.value);
                  if (titleMissing) setTitleMissing(false);
                }}
                className={`${fieldClass} ${titleMissing ? 'border-rose-500 focus:border-rose-500 focus:ring-rose-500/20' : ''}`}
              />
              {titleMissing && (
                <p id="quick-task-name-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {t('titleRequired')}
                </p>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="quick-task-priority" className={labelClass}>
                  {t('priority')}
                </label>
                <select
                  id="quick-task-priority"
                  value={priority}
                  onChange={event => setPriority(event.target.value as TaskPriorityLevel)}
                  className={fieldClass}
                >
                  {TASK_PRIORITIES.map(level => (
                    <option key={level} value={level}>
                      {priorityLabel(level, locale)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="quick-task-destination" className={labelClass}>
                  {t('destination')}
                </label>
                <select
                  id="quick-task-destination"
                  value={useSprint ? 'sprint' : 'backlog'}
                  onChange={event => setDestination(event.target.value as Destination)}
                  className={fieldClass}
                >
                  {activeSprint && <option value="sprint">{activeSprint.name}</option>}
                  <option value="backlog">{t('backlog')}</option>
                </select>
              </div>
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-md bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:bg-rose-500/10 dark:text-rose-300"
              >
                {error}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
            <button
              type="button"
              onClick={openFullForm}
              className="text-xs font-semibold text-blue-700 hover:underline dark:text-blue-300"
            >
              {t('fullForm')}
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="h-9 rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
              >
                {t('cancel')}
              </button>
              <button
                type="submit"
                disabled={saving || columnState === 'loading' || columnState === 'retrying'}
                className="h-9 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? t('creating') : t('create')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
