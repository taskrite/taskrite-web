import React from 'react';
import { Link } from 'react-router-dom';
import { translate } from '@/i18n';
import { formatPercent } from '@/lib/format/localeFormatting';
import { createTask } from '@/features/task-management/api/taskApi';
import { getTaskApiErrorMessage } from '@/features/task-management/api/apiResult';
import { buildEpicOverview } from '@/features/task-management/utils/planning/epicProgress';
import { type TaskItem } from '@/features/task-management/api/taskData';
import { fetchTaskSummariesForProduct } from '@/features/task-management/api/taskApi';
import { taskHref, taskKey } from '@/features/task-management/utils/taskKey';
import type { ProductColumn } from '@/features/task-management/types';

/**
 * Every epic of the product with how far its work has come, so the Product Owner can see the big picture
 * without opening each epic. New epics can be added here; they start in the backlog.
 */
export function EpicOverview({
  productId,
  columns,
  locale,
  canEdit,
}: {
  productId: number;
  columns: Array<Pick<ProductColumn, 'id' | 'status'> & Partial<ProductColumn>>;
  locale: string;
  canEdit: boolean;
}) {
  const t = (key: string, values?: Record<string, string | number>) => translate(locale, `taskPlanning.${key}`, values);
  const [tasks, setTasks] = React.useState<TaskItem[] | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [reload, setReload] = React.useState(0);
  const [draft, setDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [showDone, setShowDone] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    setFailed(false);
    fetchTaskSummariesForProduct(productId)
      .then((items: TaskItem[]) => {
        if (active) setTasks(items);
      })
      .catch(() => {
        if (active) {
          setTasks([]);
          setFailed(true);
        }
      });
    return () => {
      active = false;
    };
  }, [productId, reload]);

  const overview = React.useMemo(() => (tasks ? buildEpicOverview(tasks, columns) : []), [tasks, columns]);
  const visible = showDone ? overview : overview.filter(item => !item.done);
  const doneCount = overview.length - overview.filter(item => !item.done).length;
  const withoutEpic = tasks ? tasks.filter(task => task.taskType !== 'epic' && task.parentTaskId == null).length : 0;

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const title = draft.trim();
    if (!title || saving) return;
    setSaving(true);
    setError(null);
    try {
      await createTask({
        productId,
        title,
        description: '',
        productColumnId:
          (
            columns.find(column => column.isDefault && column.status === 'todo') ??
            columns.find(column => column.status === 'todo') ??
            columns[0]
          )?.id ?? null,
        priority: 'medium',
        assignee: '',
        assigneeId: null,
        assigneePrincipalId: null,
        dueDate: null,
        tags: [],
        sprintIds: [],
        storyPoints: null,
        taskType: 'epic',
        parentTaskId: null,
      });
      setDraft('');
      setReload(value => value + 1);
    } catch (caught) {
      setError(getTaskApiErrorMessage(caught, t('epicCreateFailed'), locale));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="px-4 py-4 sm:px-6 lg:px-8">
      <section
        className="epic-overview rounded-md border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-950/40"
        aria-labelledby="epic-overview-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="epic-overview-title" className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              {t('epicsTitle')}
            </h2>
            <p className="mt-1 max-w-3xl text-sm text-slate-600 dark:text-slate-300">{t('epicsDescription')}</p>
          </div>
          {doneCount > 0 && (
            <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input type="checkbox" checked={showDone} onChange={event => setShowDone(event.target.checked)} />
              {t('epicsShowDone', { count: doneCount })}
            </label>
          )}
        </div>
        {canEdit && (
          <form className="mt-4 flex flex-wrap items-center gap-2" onSubmit={event => void add(event)}>
            <label className="sr-only" htmlFor="epic-create-title">
              {t('epicCreateLabel')}
            </label>
            <input
              id="epic-create-title"
              value={draft}
              maxLength={200}
              disabled={saving}
              placeholder={t('epicCreatePlaceholder')}
              onChange={event => setDraft(event.target.value)}
              className="h-9 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              disabled={saving || !draft.trim()}
              className="h-9 rounded-md bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {saving ? t('saving') : t('epicCreate')}
            </button>
          </form>
        )}
        {error && (
          <p role="alert" className="mt-2 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
        {tasks === null ? (
          <p role="status" className="mt-4 text-sm text-slate-500">
            {t('loading')}
          </p>
        ) : failed ? (
          <p role="alert" className="mt-4 text-sm text-rose-600 dark:text-rose-400">
            {t('epicsLoadFailed')}
          </p>
        ) : overview.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{t('epicsEmpty')}</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-200 dark:divide-slate-800">
            {visible.map(({ epic, progress, done }) => (
              <li
                key={epic.id}
                className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,260px)] sm:items-center"
              >
                <div className="min-w-0">
                  <Link
                    to={taskHref(epic.id, epic.productId)}
                    className="block truncate text-sm font-semibold text-slate-900 hover:underline dark:text-slate-100"
                  >
                    <span className="mr-2 text-xs font-medium text-slate-500">{taskKey(epic.id, epic.productId)}</span>
                    {epic.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    {progress.total === 0
                      ? t('epicNoTasks')
                      : t('epicDoneCount', { done: progress.done, total: progress.total })}
                    {progress.points > 0 &&
                      ` · ${t('epicDonePoints', { done: progress.donePoints, total: progress.points })}`}
                    {done && ` · ${t('epicClosed')}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <progress
                    className="task-epic-progress"
                    max={100}
                    value={progress.percent}
                    aria-label={`${epic.title}: ${t('epicProgress')}`}
                  />
                  <span className="w-10 text-right text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {formatPercent(progress.percent, locale)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {tasks !== null && !failed && withoutEpic > 0 && overview.length > 0 && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            {t('epicsWithoutEpic', { count: withoutEpic })}
          </p>
        )}
      </section>
    </div>
  );
}
