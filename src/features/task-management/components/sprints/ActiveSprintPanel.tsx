import React from 'react';
import { loadSprintTasks } from '@/features/task-backlog/api/loadSprintTasks';
import type { CompleteSprintOptions } from '@/features/task-backlog/api/sprintPlanningApi';
import { summarizeSprintTasks } from '@/features/task-backlog/utils/sprintPlanningModel';
import { localeFor, translate } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import type { SprintItem, TaskItem } from '../../api/taskData';
import type { ProductColumn } from '../../types';
import { daysUntil } from '../../utils/planning/taskPlanning';
import { carryOverTargets, isSprintTaskDone } from '../../utils/sprints/activeSprint';
import { formatDateSafe } from '../../utils/taskDisplay';

type Disposition = CompleteSprintOptions['unfinishedDisposition'];
type PanelTranslate = (key: string, values?: Record<string, string | number>) => string;

type ActiveSprintPanelProps = {
  sprint: SprintItem;
  sprints: SprintItem[];
  columns: ProductColumn[];
  locale: string;
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
  onComplete: (options: CompleteSprintOptions) => Promise<void>;
};

/** Finishes the active sprint: its progress, what happens to unfinished work and whether the report is emailed. */
export function ActiveSprintPanel({
  sprint,
  sprints,
  columns,
  locale,
  onBusyChange,
  onClose,
  onComplete,
}: ActiveSprintPanelProps) {
  const tr: PanelTranslate = (key, values) => translate(locale, `ui.sprintRolloverModal.${key}`, values);
  const ts = (key: string) => translate(locale, `sprintWorkspace.${key}`);
  const errorLocale = localeFor(locale.startsWith('tr'));
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [retry, setRetry] = React.useState(0);
  const [disposition, setDisposition] = React.useState<Disposition>('backlog');
  const [sendReport, setSendReport] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const requestKeys = React.useRef(new Map<string, string>());
  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(null);
    loadSprintTasks(sprint.productId, sprint.id, controller.signal)
      .then(items => {
        if (!controller.signal.aborted) {
          setTasks(items);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setLoadError(getApiErrorMessage(err, { locale: errorLocale, operation: 'sprint.manage' }));
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [sprint.id, sprint.productId, sprint.sprintRevision, retry, errorLocale]);

  const summary = summarizeSprintTasks(tasks, task => isSprintTaskDone(task, columns));
  const targets = carryOverTargets(sprint, sprints);
  const [targetId, setTargetId] = React.useState<number | null>(null);
  const target = targets.find(candidate => candidate.id === targetId) ?? targets[0];
  const days = daysUntil(sprint.endDate);
  const blocked =
    loading || Boolean(loadError) || sprint.sprintRevision == null || (disposition === 'sprint' && !target);
  const range = [sprint.startDate, sprint.endDate]
    .filter(Boolean)
    .map(value => formatDateSafe(String(value)))
    .join(' – ');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving || blocked) return;
    const body = {
      sendReportEmail: sendReport,
      unfinishedDisposition: summary.incomplete > 0 ? disposition : ('keep' as Disposition),
      targetSprintId: summary.incomplete > 0 && disposition === 'sprint' ? target?.id : undefined,
      expectedSprintRevision: sprint.sprintRevision!,
      expectedTaskRevisions: tasks.map(task => ({
        taskId: task.id,
        sprintRevision: task.sprintRevision ?? 0,
        revision: task.revision,
      })),
    };
    // A retry of the same request reuses its key, so the server applies it once.
    const signature = JSON.stringify(body);
    let idempotencyKey = requestKeys.current.get(signature);
    if (!idempotencyKey) {
      idempotencyKey = crypto.randomUUID();
      requestKeys.current.set(signature, idempotencyKey);
    }
    setSaving(true);
    onBusyChange(true);
    setError(null);
    try {
      await onComplete({ ...body, idempotencyKey });
    } catch (err: unknown) {
      setError(getApiErrorMessage(err, { locale: errorLocale, operation: 'sprint.manage' }) || tr('finishFailed'));
    } finally {
      setSaving(false);
      onBusyChange(false);
    }
  };

  const options: Array<{ value: Disposition; label: string; hint: string; disabled?: boolean }> = [
    { value: 'backlog', label: tr('dispBacklog'), hint: tr('dispBacklogHint') },
    {
      value: 'sprint',
      label: tr('dispSprint'),
      hint: target ? tr('dispSprintHint') : tr('noTarget'),
      disabled: !target,
    },
    { value: 'keep', label: tr('dispKeep'), hint: tr('dispKeepHint') },
  ];

  return (
    <form noValidate onSubmit={submit}>
      <div className="sprint-manage-body">
        <section aria-label={tr('summary')} className="sprint-manage-summary">
          <div className="sprint-manage-summary-head">
            <strong>
              <span aria-hidden="true" className="sprint-manage-live" />
              {sprint.name}
            </strong>
            {range && <span>{range}</span>}
            {days != null && (
              <span className="sprint-manage-days" data-late={days < 0 || undefined}>
                {days > 0
                  ? tr('daysLeft', { days })
                  : days === 0
                    ? tr('endsToday')
                    : tr('overdueDays', { days: -days })}
              </span>
            )}
          </div>
          {sprint.goal?.trim() && <p>{tr('goal', { goal: sprint.goal.trim() })}</p>}
          {loading ? (
            <p role="status">{ts('loading')}</p>
          ) : loadError ? (
            <p role="alert">
              {loadError}{' '}
              <button type="button" className="sprint-manage-link" onClick={() => setRetry(value => value + 1)}>
                {ts('retry')}
              </button>
            </p>
          ) : (
            <SprintStats summary={summary} capacityPoints={sprint.capacityPoints} tr={tr} />
          )}
        </section>

        {!loading && !loadError && (
          <fieldset className="sprint-manage-finish" disabled={saving}>
            <legend>{tr('finishLegend')}</legend>
            {summary.incomplete > 0 ? (
              <>
                <p>{tr('unfinishedQuestion', { count: summary.incomplete, points: summary.incompletePoints })}</p>
                {options.map(option => (
                  <label
                    key={option.value}
                    className="sprint-manage-option"
                    data-disabled={option.disabled || undefined}
                  >
                    <input
                      type="radio"
                      name="sprint-disposition"
                      value={option.value}
                      checked={disposition === option.value}
                      disabled={option.disabled}
                      onChange={() => setDisposition(option.value)}
                    />
                    <span>
                      <span>{option.label}</span>
                      <small>{option.hint}</small>
                    </span>
                  </label>
                ))}
                {disposition === 'sprint' && target && (
                  <label className="sprint-manage-target">
                    {ts('targetSprint')}
                    <select value={target.id} onChange={event => setTargetId(Number(event.target.value))}>
                      {targets.map(candidate => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.name}
                          {candidate.startDate ? ` · ${formatDateSafe(candidate.startDate)}` : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </>
            ) : (
              <p>{tr('allDone')}</p>
            )}
            <label className="sprint-manage-check">
              <input type="checkbox" checked={sendReport} onChange={event => setSendReport(event.target.checked)} />
              {tr('sendReport')}
            </label>
          </fieldset>
        )}
        {sprint.sprintRevision == null && (
          <p role="alert" className="sprint-field-error">
            {ts('missingRevision')}
          </p>
        )}
        {error && (
          <p role="alert" className="sprint-field-error">
            {error}
          </p>
        )}
      </div>
      <footer>
        <span className="sprint-manage-note">{tr('finishNote')}</span>
        <button type="button" className="task-column-form-button" disabled={saving} onClick={onClose}>
          {ts('cancel')}
        </button>
        <button type="submit" className="task-column-form-button" data-primary disabled={saving || blocked}>
          {saving ? tr('finishing') : tr('finish')}
        </button>
      </footer>
    </form>
  );
}

function SprintStats({
  summary,
  capacityPoints,
  tr,
}: {
  summary: ReturnType<typeof summarizeSprintTasks>;
  capacityPoints: SprintItem['capacityPoints'];
  tr: PanelTranslate;
}) {
  const percent = summary.totalPoints ? Math.round((summary.completedPoints / summary.totalPoints) * 100) : 0;
  return (
    <dl className="sprint-manage-stats">
      <div>
        <dt>{tr('storyPoints')}</dt>
        <dd>
          {summary.completedPoints} / {summary.totalPoints}
        </dd>
        <span
          role="img"
          className="sprint-manage-bar"
          aria-label={tr('pointsProgress', { done: summary.completedPoints, total: summary.totalPoints })}
        >
          <span style={{ width: `${percent}%` }} />
        </span>
      </div>
      <div>
        <dt>{tr('doneTasks')}</dt>
        <dd>
          {summary.completed} / {summary.total}
        </dd>
      </div>
      <div>
        <dt>{tr('capacity')}</dt>
        <dd>{capacityPoints != null ? `${capacityPoints} SP` : tr('noCapacity')}</dd>
      </div>
    </dl>
  );
}
