import React from 'react';
import { translate } from '@/i18n';
import { updateSprintNotes } from '@/features/task-management/api/taskPlanningApi';
import { getTaskApiErrorMessage } from '@/features/task-management/api/apiResult';
import type { SprintItem } from '@/features/task-management/api/taskData';

type Notes = { reviewNotes: string; retrospectiveNotes: string };
const fromSprint = (sprint: SprintItem): Notes => ({
  reviewNotes: sprint.reviewNotes ?? '',
  retrospectiveNotes: sprint.retrospectiveNotes ?? '',
});

/**
 * Sprint review and retrospective notes for an active or completed sprint. Collapsed by default;
 * opens on its own when notes already exist so the team sees what it agreed on.
 */
export function SprintNotes({
  sprint,
  locale,
  canEdit = true,
}: {
  sprint: SprintItem;
  locale: string;
  canEdit?: boolean;
}) {
  const [saved, setSaved] = React.useState<Notes>(() => fromSprint(sprint));
  const [draft, setDraft] = React.useState<Notes>(() => fromSprint(sprint));
  const [state, setState] = React.useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    const next = fromSprint(sprint);
    setSaved(next);
    setDraft(next);
    setState('idle');
    setError(null);
  }, [sprint.id, sprint.reviewNotes, sprint.retrospectiveNotes]); // eslint-disable-line react-hooks/exhaustive-deps -- only a different sprint or new server notes reset the draft
  const dirty = draft.reviewNotes !== saved.reviewNotes || draft.retrospectiveNotes !== saved.retrospectiveNotes;
  const hasNotes = Boolean(saved.reviewNotes.trim() || saved.retrospectiveNotes.trim());
  const t = (key: string) => translate(locale, `taskPlanning.${key}`);
  const save = async () => {
    setState('saving');
    setError(null);
    try {
      const result = await updateSprintNotes(sprint.id, {
        reviewNotes: draft.reviewNotes.trim() || null,
        retrospectiveNotes: draft.retrospectiveNotes.trim() || null,
      });
      const next = fromSprint(result);
      setSaved(next);
      setDraft(next);
      setState('saved');
    } catch (caught) {
      setState('idle');
      setError(getTaskApiErrorMessage(caught, t('notesFailed'), locale));
    }
  };
  const field = (key: keyof Notes, label: string, placeholder: string) => {
    const id = `sprint-${sprint.id}-${key}`;
    return (
      <div className="grid gap-1">
        <label htmlFor={id} className="text-xs font-semibold text-slate-600 dark:text-slate-300">
          {label}
        </label>
        <textarea
          id={id}
          rows={3}
          maxLength={8000}
          readOnly={!canEdit}
          value={draft[key]}
          placeholder={placeholder}
          onChange={event => {
            setDraft(current => ({ ...current, [key]: event.target.value }));
            setState('idle');
          }}
          className="w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-sky-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
        />
      </div>
    );
  };
  return (
    <details
      className="sprint-notes mt-3 rounded-md border border-slate-200 px-3 py-2 dark:border-slate-700"
      open={hasNotes || undefined}
    >
      <summary className="cursor-pointer text-xs font-semibold text-slate-700 dark:text-slate-200">
        {t('notesTitle')}
        {hasNotes ? '' : ` · ${t('notesEmpty')}`}
      </summary>
      <div className="mt-2 grid gap-3">
        {field('reviewNotes', t('reviewNotes'), t('reviewPlaceholder'))}
        {field('retrospectiveNotes', t('retrospectiveNotes'), t('retroPlaceholder'))}
        {error && (
          <p role="alert" className="text-xs text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}
        {canEdit && (
          <div className="flex items-center justify-end gap-2">
            <span role="status" className="text-xs text-slate-500 dark:text-slate-400">
              {state === 'saved' && !dirty ? t('notesSaved') : ''}
            </span>
            <button
              type="button"
              disabled={!dirty || state === 'saving'}
              onClick={() => void save()}
              className="rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
            >
              {state === 'saving' ? t('saving') : t('save')}
            </button>
          </div>
        )}
      </div>
    </details>
  );
}
