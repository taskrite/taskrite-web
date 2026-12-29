import { getApiErrorMessage } from '@/lib/api/apiErrors';
import React from 'react';
import { translate } from '@/i18n';
import type { SprintItem, TaskItem } from '@/features/task-management';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { loadSprintTasks } from '../api/loadSprintTasks';
import { summarizeSprintTasks } from '../utils/sprintPlanningModel';
import type { CompleteSprintOptions } from '../api/sprintPlanningApi';

export type SprintCloseNotes = { reviewNotes: string | null; retrospectiveNotes: string | null };

export function CompleteSprintDialog({
  sprint,
  nextSprint,
  nextSprints,
  theme,
  locale = 'tr',
  isTaskCompleted,
  onClose,
  onConfirm,
  onRefresh,
}: {
  sprint: SprintItem;
  nextSprint: SprintItem | null;
  theme: 'light' | 'dark';
  locale?: string;
  nextSprints?: SprintItem[];
  isTaskCompleted: (task: TaskItem) => boolean;
  onClose: () => void;
  onConfirm: (options: CompleteSprintOptions, startNext?: SprintItem, notes?: SprintCloseNotes) => Promise<void>;
  onRefresh?: () => Promise<void>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, values?: Record<string, string | number>) =>
    translate(locale, `sprintWorkspace.${key}`, values);
  const errorLocale = locale === 'tr' ? 'tr' : locale === 'en' ? 'en' : undefined;
  const root = React.useRef<HTMLDivElement>(null);
  const running = React.useRef(false);
  const [saving, setSaving] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [tasks, setTasks] = React.useState<TaskItem[]>([]);
  const [retry, setRetry] = React.useState(0);
  const [disposition, setDisposition] = React.useState<'keep' | 'backlog' | 'sprint'>('backlog');
  const [mutationError, setMutationError] = React.useState<string | null>(null);
  const requestKeys = React.useRef(new Map<string, string>());
  const candidates = (nextSprints ?? (nextSprint ? [nextSprint] : [])).filter(
    candidate =>
      candidate.id !== sprint.id &&
      candidate.productId === sprint.productId &&
      candidate.status === 'planned' &&
      (!sprint.endDate || !candidate.startDate || candidate.startDate > sprint.endDate),
  );
  const [targetId, setTargetId] = React.useState(nextSprint?.id ?? 0);
  const target = candidates.find(candidate => candidate.id === targetId) ?? candidates[0];
  // Closing a sprint usually opens the next one; offered here so the team does not have to find it in the backlog.
  const [startNext, setStartNext] = React.useState(false);
  // Review and retrospective notes can be written while closing; they are saved with the sprint after it closes.
  const [reviewNotes, setReviewNotes] = React.useState(sprint.reviewNotes ?? '');
  const [retroNotes, setRetroNotes] = React.useState(sprint.retrospectiveNotes ?? '');
  const notesChanged =
    reviewNotes.trim() !== (sprint.reviewNotes ?? '').trim() ||
    retroNotes.trim() !== (sprint.retrospectiveNotes ?? '').trim();
  useDialogFocus(true, root, () => {
    if (!running.current) onClose();
  });
  React.useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    loadSprintTasks(sprint.productId, sprint.id, controller.signal)
      .then(items => {
        if (!controller.signal.aborted) {
          setTasks(items);
          setLoading(false);
        }
      })
      .catch(err => {
        if (!controller.signal.aborted) {
          setError(getApiErrorMessage(err, { locale: errorLocale, operation: 'sprint.manage' }));
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [sprint.id, sprint.productId, sprint.sprintRevision, retry, errorLocale]);
  const summary = summarizeSprintTasks(tasks, isTaskCompleted);
  const submit = async () => {
    if (
      running.current ||
      loading ||
      error ||
      sprint.status !== 'active' ||
      sprint.sprintRevision == null ||
      (disposition === 'sprint' && !target)
    )
      return;
    running.current = true;
    setSaving(true);
    const body = {
      sendReportEmail: true,
      unfinishedDisposition: disposition,
      targetSprintId: disposition === 'sprint' ? target?.id : undefined,
      expectedSprintRevision: sprint.sprintRevision!,
      expectedTaskRevisions: tasks.map(task => ({
        taskId: task.id,
        sprintRevision: task.sprintRevision ?? 0,
        revision: task.revision,
      })),
    };
    const signature = JSON.stringify(body);
    setMutationError(null);
    try {
      let idempotencyKey = requestKeys.current.get(signature);
      if (!idempotencyKey) {
        idempotencyKey = crypto.randomUUID();
        requestKeys.current.set(signature, idempotencyKey);
      }
      const notes = notesChanged
        ? { reviewNotes: reviewNotes.trim() || null, retrospectiveNotes: retroNotes.trim() || null }
        : undefined;
      const next = startNext && target ? target : undefined;
      if (notes) await onConfirm({ ...body, idempotencyKey }, next, notes);
      else if (next) await onConfirm({ ...body, idempotencyKey }, next);
      else await onConfirm({ ...body, idempotencyKey });
    } catch (err: unknown) {
      setMutationError(getApiErrorMessage(err, { locale: errorLocale, operation: 'sprint.manage' }));
    } finally {
      running.current = false;
      setSaving(false);
    }
  };
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      role="presentation"
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        if (!running.current) onClose();
      }}
    >
      <div
        ref={root}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="complete-sprint-title"
        aria-busy={saving}
        className={`max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border ${workspace.modal}`}
      >
        <div className={`border-b p-5 ${workspace.border}`}>
          <h2 id="complete-sprint-title" className={`text-lg font-semibold ${workspace.textPrimary}`}>
            {t('complete')}
          </h2>
          <p className={`mt-1 text-sm ${workspace.textSecondary}`}>{sprint.name}</p>
          {sprint.goal?.trim() && (
            <p className={`mt-2 text-sm ${workspace.textPrimary}`}>
              <span className="font-semibold">{t('goalLabel')}:</span> {sprint.goal.trim()}
            </p>
          )}
          {sprint.goal?.trim() && <p className={`mt-1 text-xs ${workspace.textSecondary}`}>{t('goalReviewHint')}</p>}
        </div>
        <div className="space-y-4 p-5">
          {loading ? (
            <p role="status" className={workspace.textSecondary}>
              {t('loading')}
            </p>
          ) : error ? (
            <div role="alert" className={workspace.textSecondary}>
              {error}{' '}
              <button type="button" onClick={() => setRetry(value => value + 1)} className="underline">
                {t('retry')}
              </button>
            </div>
          ) : (
            <>
              <dl className={`grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 ${workspace.textSecondary}`}>
                {[
                  [t('total'), summary.total],
                  [t('done'), summary.completed],
                  [t('open'), summary.incomplete],
                  [t('points'), `${summary.totalPoints} SP`],
                  [t('donePoints'), `${summary.completedPoints} SP`],
                  [t('remaining'), `${summary.incompletePoints} SP`],
                ].map(([label, value]) => (
                  <div key={label} className={`rounded-md border p-3 ${workspace.border}`}>
                    <dt>{label}</dt>
                    <dd className={`mt-1 text-xl font-semibold ${workspace.textPrimary}`}>{value}</dd>
                  </div>
                ))}
              </dl>
              {summary.unestimated > 0 && (
                <p className={`text-xs ${workspace.textSecondary}`}>
                  {t('unestimated', { count: summary.unestimated })}
                </p>
              )}
              {summary.incomplete > 0 && (
                <fieldset className={`space-y-2 text-sm ${workspace.textSecondary}`}>
                  <legend className={`mb-2 font-semibold ${workspace.textPrimary}`}>{t('unfinished')}</legend>
                  <label className="flex items-center gap-2">
                    <input
                      name="unfinishedDisposition"
                      type="radio"
                      disabled={saving}
                      checked={disposition === 'backlog'}
                      onChange={() => setDisposition('backlog')}
                    />{' '}
                    {t('backlog')}
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      name="unfinishedDisposition"
                      type="radio"
                      disabled={saving || !target}
                      checked={disposition === 'sprint'}
                      onChange={() => setDisposition('sprint')}
                    />{' '}
                    {t('move')}
                    {!target && ` · ${t('noCandidate')}`}
                  </label>
                  {disposition === 'sprint' && target && (
                    <select
                      aria-label={t('targetSprint')}
                      value={target.id}
                      disabled={saving}
                      onChange={event => setTargetId(Number(event.target.value))}
                      className={`w-full rounded-md border px-3 py-2 ${workspace.inputSoft}`}
                    >
                      {candidates.map(candidate => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.name}
                        </option>
                      ))}
                    </select>
                  )}
                  <label className="flex items-center gap-2">
                    <input
                      name="unfinishedDisposition"
                      type="radio"
                      disabled={saving}
                      checked={disposition === 'keep'}
                      onChange={() => setDisposition('keep')}
                    />{' '}
                    {t('keep')}
                  </label>
                  <p className="text-xs">{t('membership')}</p>
                </fieldset>
              )}
              {target && (
                <label className={`flex items-start gap-2 text-sm ${workspace.textPrimary}`}>
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    disabled={saving}
                    checked={startNext}
                    onChange={event => setStartNext(event.target.checked)}
                  />
                  <span>{t('startNextAfter', { name: target.name })}</span>
                </label>
              )}
              <fieldset className="space-y-2">
                <legend className={`mb-1 text-sm font-semibold ${workspace.textPrimary}`}>
                  {translate(locale, 'taskPlanning.closeNotesTitle')}
                </legend>
                <label className={`block text-xs font-medium ${workspace.textSecondary}`}>
                  {translate(locale, 'taskPlanning.reviewNotes')}
                  <textarea
                    value={reviewNotes}
                    disabled={saving}
                    rows={2}
                    maxLength={8000}
                    placeholder={translate(locale, 'taskPlanning.reviewPlaceholder')}
                    onChange={event => setReviewNotes(event.target.value)}
                    className={`mt-1 w-full resize-y rounded-md border px-3 py-2 text-sm ${workspace.inputSoft}`}
                  />
                </label>
                <label className={`block text-xs font-medium ${workspace.textSecondary}`}>
                  {translate(locale, 'taskPlanning.retrospectiveNotes')}
                  <textarea
                    value={retroNotes}
                    disabled={saving}
                    rows={3}
                    maxLength={8000}
                    placeholder={translate(locale, 'taskPlanning.retroPlaceholder')}
                    onChange={event => setRetroNotes(event.target.value)}
                    className={`mt-1 w-full resize-y rounded-md border px-3 py-2 text-sm ${workspace.inputSoft}`}
                  />
                </label>
              </fieldset>
              <p className={`text-sm ${workspace.textSecondary}`}>{t('closeHint')}</p>
              {sprint.sprintRevision == null && (
                <p role="alert" className="sprint-field-error">
                  {t('missingRevision')}
                </p>
              )}
              {mutationError && (
                <p role="alert" className="sprint-field-error">
                  {mutationError}
                </p>
              )}
              {onRefresh && (mutationError || sprint.sprintRevision == null) && (
                <button
                  type="button"
                  disabled={saving}
                  className="text-sm underline"
                  onClick={async () => {
                    try {
                      await onRefresh();
                      setMutationError(null);
                      setRetry(value => value + 1);
                    } catch {
                      setMutationError(t('refreshError'));
                    }
                  }}
                >
                  {t('refresh')}
                </button>
              )}
            </>
          )}
        </div>
        <div className={`flex justify-end gap-2 border-t p-4 ${workspace.border}`}>
          <WorkspaceButton theme={theme} disabled={saving} onClick={onClose}>
            {t('cancel')}
          </WorkspaceButton>
          <WorkspaceButton
            theme={theme}
            variant="primary"
            disabled={
              saving ||
              loading ||
              Boolean(error) ||
              sprint.status !== 'active' ||
              sprint.sprintRevision == null ||
              (disposition === 'sprint' && !target)
            }
            onClick={() => void submit()}
          >
            {t(saving ? 'completing' : 'complete')}
          </WorkspaceButton>
        </div>
      </div>
    </div>
  );
}
