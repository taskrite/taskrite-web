import React from 'react';
import { translate } from '@/i18n';
import { formatPercent } from '@/lib/format/localeFormatting';
import { buildSprintCapacity, summarizeSprintTasks } from '../utils/sprintPlanningModel';
import { fetchSprintAnalytics, type SprintHistoryItem } from '../api/sprintPlanningApi';

/**
 * A completed sprint's live task list no longer matches what was committed: unfinished work may have moved to the
 * backlog or the next sprint when it closed. Its readout must come from the closure snapshot the API recorded,
 * otherwise a sprint that finished 5 of 16 points shows "1 task, 100% complete".
 */
export function useSprintClosure(
  sprintId: number | null | undefined,
  status: string | null | undefined,
  refreshKey?: unknown,
) {
  const [closure, setClosure] = React.useState<SprintHistoryItem | null>(null);
  React.useEffect(() => {
    setClosure(null);
    if (!sprintId || status !== 'completed') return;
    const controller = new AbortController();
    fetchSprintAnalytics(sprintId, controller.signal)
      .then(analytics => {
        if (!controller.signal.aborted)
          setClosure(analytics.closure?.historyAvailable === false ? null : (analytics.closure ?? null));
      })
      .catch(() => {
        /* Fall back to the live task list when the closure cannot be loaded. */
      });
    return () => controller.abort();
  }, [sprintId, status, refreshKey]);
  return closure;
}

const count = (value: number | null | undefined) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

export function SprintReadout({
  summary,
  total,
  target,
  locale,
  small = false,
  closure = null,
}: {
  summary: ReturnType<typeof summarizeSprintTasks>;
  total: number;
  target?: number | null;
  locale: string;
  small?: boolean;
  closure?: SprintHistoryItem | null;
}) {
  const t = (key: string, values?: Record<string, string | number>) =>
    translate(locale, `sprintWorkspace.${key}`, values);
  const closedTotal = count(closure?.totalTasks);
  const fromClosure = closure != null && closedTotal != null;
  const view = fromClosure
    ? (() => {
        const done = count(closure.completedTasks) ?? 0;
        const planned = count(closure.plannedStoryPoints) ?? 0;
        const donePoints = count(closure.completedStoryPoints) ?? 0;
        return {
          total: closedTotal,
          completed: done,
          incomplete: count(closure.incompleteTasks) ?? Math.max(closedTotal - done, 0),
          overdue: summary.overdue,
          totalPoints: planned,
          completedPoints: donePoints,
          incompletePoints: Math.max(planned - donePoints, 0),
          progress:
            count(closure.completionPercent) != null
              ? Math.round(closure.completionPercent as number)
              : closedTotal > 0
                ? Math.round((done / closedTotal) * 100)
                : 0,
          unestimated: 0,
        };
      })()
    : { ...summary, total };
  const complete = fromClosure || summary.total === total;
  const capacity = buildSprintCapacity(target, view.totalPoints, complete);
  const values = [
    ['total', view.total],
    ['done', view.completed],
    ['overdue', view.overdue],
    ['points', `${view.totalPoints} SP`],
    ['donePoints', `${view.completedPoints} SP`],
    ...(!small
      ? [
          ['open', view.incomplete],
          ['remaining', `${view.incompletePoints} SP`],
          ['capacity', capacity.target == null ? t('noTarget') : `${capacity.target} SP`],
        ]
      : []),
  ];
  return (
    <div className={`sprint-readout ${small ? 'sprint-readout-compact' : ''}`}>
      <dl>
        {values.map(([key, value]) => (
          <div key={key}>
            <dt>{t(String(key))}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!complete && <p>{t('partial', { loaded: summary.total, total })}</p>}
      {complete && view.total > 0 && (
        <div className="sprint-progress">
          <span>
            {t('progress')} <strong>{formatPercent(view.progress, locale)}</strong>
          </span>
          <progress aria-label={t('progress')} max={100} value={view.progress} />
        </div>
      )}
      {!small && capacity.utilization != null && (
        <p>
          {t('utilization')} <strong>{formatPercent(capacity.utilization, locale)}</strong>
        </p>
      )}
      {/* Planned scope beyond the agreed capacity is a planning risk; a closed sprint only reports it. */}
      {!fromClosure &&
        complete &&
        capacity.target != null &&
        capacity.target > 0 &&
        view.totalPoints > capacity.target && (
          <p role="status" className="sprint-readout-warning">
            {t('startOverCapacity', { points: view.totalPoints, capacity: capacity.target })}
          </p>
        )}
      {!small && view.unestimated > 0 && <p>{t('unestimated', { count: view.unestimated })}</p>}
      {fromClosure && <p>{t('closureScope')}</p>}
    </div>
  );
}
