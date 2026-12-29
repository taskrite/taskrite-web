import React from 'react';
import { translate } from '@/i18n';
import { formatPercent } from '@/lib/format/localeFormatting';
import { createTask } from '../../api/taskApi';
import { getTaskApiErrorMessage } from '../../api/apiResult';
import { localizeDefaultColumnLabel } from '../../utils/board/columnLabels';
import { isTaskDone, summarizeEpic } from '../../utils/planning/epicProgress';
import { resolveDefaultTaskColumn } from '../../utils/editor/quickCreateTask';
import { type TaskItem } from '../../api/taskData';
import { fetchTaskSummariesForProduct } from '../../api/taskApi';
import { taskHref, taskKey } from '../../utils/taskKey';
import { TASK_TYPE_ICONS } from '../../utils/planning/taskPlanning';
import { useProductColumns } from '../../hooks/useProductColumns';

/**
 * The work inside an epic, on the epic's own detail: progress, the child tasks with their status,
 * and a quick way to add a task to the epic (it goes to the product backlog).
 */
export function EpicChildrenPanel({
  epic,
  locale,
  canEdit,
}: {
  epic: { id: number; productId?: number | null; title: string };
  locale: string;
  canEdit: boolean;
}) {
  const t = (key: string, values?: Record<string, string | number>) => translate(locale, `taskPlanning.${key}`, values);
  const productId = epic.productId ?? undefined;
  const { columns } = useProductColumns(productId ?? null);
  const [children, setChildren] = React.useState<TaskItem[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [reload, setReload] = React.useState(0);
  const [draft, setDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!productId) return;
    let active = true;
    setFailed(false);
    fetchTaskSummariesForProduct(productId)
      .then(items => {
        if (active)
          setChildren(items.filter((task: TaskItem) => task.parentTaskId === epic.id && task.taskType !== 'epic'));
      })
      .catch(() => {
        if (active) {
          setChildren([]);
          setFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [epic.id, productId, reload]);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = draft.trim();
    if (!title || !productId || saving) return;
    const column = resolveDefaultTaskColumn(columns);
    setSaving(true);
    setError(null);
    try {
      await createTask({
        productId,
        title,
        description: '',
        productColumnId: column?.id ?? null,
        priority: 'medium',
        assignee: '',
        assigneeId: null,
        assigneePrincipalId: null,
        dueDate: null,
        tags: [],
        sprintIds: [],
        storyPoints: null,
        taskType: 'task',
        parentTaskId: epic.id,
      });
      setDraft('');
      setReload(value => value + 1);
    } catch (caught) {
      setError(getTaskApiErrorMessage(caught, t('epicAddFailed'), locale));
    } finally {
      setSaving(false);
    }
  };

  const progress = children ? summarizeEpic(children, columns) : null;
  const ordered = children
    ? [...children].sort((a, b) => Number(isTaskDone(a, columns)) - Number(isTaskDone(b, columns)))
    : [];
  return (
    <section className="task-workspace-section task-epic-children" aria-label={t('epicWork')}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-950 dark:text-slate-100">{t('epicWork')}</h2>
        {progress && progress.total > 0 && (
          <span className="text-xs text-slate-600 dark:text-slate-300">
            {t('epicDoneCount', { done: progress.done, total: progress.total })}
            {progress.points > 0 && ` · ${t('epicDonePoints', { done: progress.donePoints, total: progress.points })}`}
          </span>
        )}
      </div>
      {children === null ? (
        <p role="status" className="text-xs text-slate-500">
          {t('loading')}
        </p>
      ) : (
        <>
          {progress && progress.total > 0 && (
            <div className="flex items-center gap-3">
              <progress
                className="task-epic-progress"
                max={100}
                value={progress.percent}
                aria-label={t('epicProgress')}
              />
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {formatPercent(progress.percent, locale)}
              </span>
            </div>
          )}
          {progress && progress.unestimated > 0 && progress.total > 0 && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('epicUnestimated', { count: progress.unestimated })}
            </p>
          )}
          {failed ? (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {t('epicLoadFailed')}
            </p>
          ) : ordered.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">{t('epicEmpty')}</p>
          ) : (
            <ul className="space-y-1">
              {ordered.map(child => {
                const done = isTaskDone(child, columns);
                const column = columns.find(item => item.id === child.productColumnId);
                return (
                  <li
                    key={child.id}
                    className="flex items-center gap-2 rounded-md border border-slate-200 px-2 py-1.5 text-xs dark:border-slate-700"
                  >
                    <span aria-hidden="true">{TASK_TYPE_ICONS[child.taskType ?? 'task'] ?? TASK_TYPE_ICONS.task}</span>
                    <a
                      href={taskHref(child.id, child.productId)}
                      className={`min-w-0 flex-1 truncate hover:underline ${done ? 'text-slate-400 line-through' : 'text-slate-800 dark:text-slate-200'}`}
                    >
                      {taskKey(child.id, child.productId)} · {child.title}
                    </a>
                    {child.storyPoints != null && (
                      <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                        {child.storyPoints} SP
                      </span>
                    )}
                    {column && (
                      <span className="shrink-0 text-[11px] text-slate-500 dark:text-slate-400">
                        {localizeDefaultColumnLabel(column.columnLabel ?? column.status, locale)}
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {canEdit && (
            <form className="flex flex-wrap items-center gap-2" onSubmit={event => void add(event)}>
              <label className="sr-only" htmlFor={`epic-add-${epic.id}`}>
                {t('epicAddLabel')}
              </label>
              <input
                id={`epic-add-${epic.id}`}
                value={draft}
                maxLength={200}
                disabled={saving}
                placeholder={t('epicAddPlaceholder')}
                onChange={event => setDraft(event.target.value)}
                className="min-w-0 flex-1 rounded-md border border-tr-border bg-tr-surface px-2 py-1.5 text-xs text-tr-text-primary"
              />
              <button type="submit" disabled={saving || !draft.trim()} className="task-primary-button">
                {saving ? t('saving') : t('epicAdd')}
              </button>
            </form>
          )}
          {canEdit && <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('epicAddHint')}</p>}
          {error && (
            <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
              {error}
            </p>
          )}
        </>
      )}
    </section>
  );
}
