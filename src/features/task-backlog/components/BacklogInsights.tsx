import React from 'react';
import { SprintHistoryCharts } from './SprintHistoryCharts';
import type { TaskItem, SprintItem } from '@/features/task-management';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { buildWorkload, summarizeSprintTasks } from '../utils/sprintPlanningModel';
import { startOfToday } from '../utils/dueDate';
import { loadSprintTasks } from '../api/loadSprintTasks';
import { SprintReadout, useSprintClosure } from './SprintReadout';
import { translate } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api/apiErrors';

export function BacklogInsights({
  productId,
  sprint,
  isTaskCompleted,
  theme,
  refreshVersion,
  locale = 'tr',
}: {
  productId: number;
  sprint: SprintItem | null;
  isTaskCompleted: (task: TaskItem) => boolean;
  theme: 'light' | 'dark';
  refreshVersion: number;
  locale?: 'en' | 'tr';
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string) => translate(locale, `sprintWorkspace.${key}`);
  const [state, setState] = React.useState<{ tasks: TaskItem[]; loading: boolean; error: string | null }>({
    tasks: [],
    loading: true,
    error: null,
  });
  const [retry, setRetry] = React.useState(0);
  React.useEffect(() => {
    const controller = new AbortController();
    setState({ tasks: [], loading: true, error: null });
    loadSprintTasks(productId, sprint?.id ?? 0, controller.signal)
      .then(tasks => {
        if (!controller.signal.aborted) setState({ tasks, loading: false, error: null });
      })
      .catch(error => {
        if (!controller.signal.aborted)
          setState({
            tasks: [],
            loading: false,
            error: getApiErrorMessage(error, { locale, operation: 'sprint.manage' }),
          });
      });
    return () => controller.abort();
  }, [productId, sprint?.id, refreshVersion, retry, locale]);
  const closure = useSprintClosure(sprint?.id, sprint?.status, refreshVersion);
  const summary = summarizeSprintTasks(state.tasks, isTaskCompleted, startOfToday());
  const workload = buildWorkload(state.tasks, t('unassigned'));
  const card = `rounded-md border p-4 ${workspace.surface}`;
  return (
    <div className="mt-4 grid gap-4 lg:grid-cols-2">
      <section className={card}>
        <h3 className={`text-sm font-semibold ${workspace.textPrimary}`}>{sprint?.name ?? 'Backlog'}</h3>
        {state.loading ? (
          <p role="status" className={`mt-3 text-sm ${workspace.textSecondary}`}>
            {t('loading')}
          </p>
        ) : state.error ? (
          <div role="alert" className={`mt-3 text-sm ${workspace.textSecondary}`}>
            {state.error}{' '}
            <button type="button" onClick={() => setRetry(value => value + 1)} className="underline">
              {t('retry')}
            </button>
          </div>
        ) : state.tasks.length === 0 && !closure ? (
          <p className={`mt-3 text-sm ${workspace.textSecondary}`}>{t('empty')}</p>
        ) : (
          <SprintReadout
            summary={summary}
            total={summary.total}
            target={sprint?.capacityPoints}
            locale={locale}
            closure={closure}
          />
        )}
      </section>
      <section className={card}>
        <h3 className={`text-sm font-semibold ${workspace.textPrimary}`}>{t('workload')}</h3>
        {!state.loading && !state.error && workload.length > 0 ? (
          <div className="mt-3 max-h-64 space-y-3 overflow-y-auto">
            {workload.map(person => (
              <div key={person.key}>
                <div className={`flex justify-between gap-3 text-xs ${workspace.textSecondary}`}>
                  <span className="truncate">{person.name}</span>
                  <span className="shrink-0">
                    {translate(locale, 'auto.taskBacklogPlanner_taskCount', { count: person.count })} · {person.points}{' '}
                    SP
                  </span>
                </div>
                <div className="mt-1 h-1 rounded-full bg-blue-500/10">
                  <div
                    className="h-full rounded-full bg-blue-500"
                    style={{ width: `${(person.count / summary.total) * 100}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className={`mt-3 text-sm ${workspace.textSecondary}`}>
            {state.loading ? t('loading') : (state.error ?? t('empty'))}
          </p>
        )}
      </section>
      <SprintHistoryCharts
        key={productId}
        productId={productId}
        sprintId={sprint?.id}
        theme={theme}
        locale={locale}
        refreshVersion={refreshVersion}
      />
    </div>
  );
}
