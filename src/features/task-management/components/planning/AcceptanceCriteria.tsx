import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { translate } from '@/i18n';
import { safeMarkdownUrlTransform } from '@/lib/security/markdownSecurity';
import { parseCriteria, toggleCriterion } from '../../utils/planning/acceptanceChecklist';
import type { PlanningProps } from './planningProps';

/** Acceptance criteria as a checklist when they are written as one, otherwise as rendered Markdown. */
export function AcceptanceCriteria({ selectedTask, locale, onSavePlanning }: PlanningProps) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState('');
  const [saving, setSaving] = React.useState(false);
  const areaRef = React.useRef<HTMLTextAreaElement>(null);
  React.useEffect(() => {
    setEditing(false);
  }, [selectedTask.id]);
  React.useEffect(() => {
    if (editing) areaRef.current?.focus();
  }, [editing]);
  const criteria = selectedTask.acceptanceCriteria?.trim() ?? '';
  const start = () => {
    setDraft(selectedTask.acceptanceCriteria ?? '');
    setEditing(true);
  };
  /** Resolves true when the criteria were saved; a failure is explained by the caller's notification. */
  const persist = async (acceptanceCriteria: string | null) => {
    if (!onSavePlanning) return false;
    setSaving(true);
    try {
      await onSavePlanning({ acceptanceCriteria });
      return true;
    } catch {
      return false;
    } finally {
      setSaving(false);
    }
  };
  const title = translate(locale, 'taskPlanning.acceptanceCriteria');
  const checklist = parseCriteria(criteria);
  if (!editing && !criteria)
    return onSavePlanning ? (
      <button type="button" onClick={start} className="task-add-chip">
        <span aria-hidden="true">+</span>
        {title}
      </button>
    ) : null;
  const save = async () => {
    // A failed save keeps the editor open with the draft.
    if (await persist(draft.trim() ? draft : null)) setEditing(false);
  };
  const toggle = async (line: number, checked: boolean) => {
    if (!saving) await persist(toggleCriterion(selectedTask.acceptanceCriteria ?? '', line, checked));
  };
  return (
    <section className="task-workspace-section task-acceptance-criteria" aria-label={title}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-950 dark:text-slate-100">
          {title}
          {!editing && checklist.total > 0 && (
            <span
              className={`ml-2 text-xs font-semibold ${checklist.done === checklist.total ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'}`}
            >
              {translate(locale, 'taskPlanning.criteriaMet', { done: checklist.done, total: checklist.total })}
            </span>
          )}
        </h2>
        {!editing && onSavePlanning && criteria && (
          <button
            type="button"
            onClick={start}
            className="text-xs font-semibold text-sky-700 hover:text-sky-900 dark:text-sky-300 dark:hover:text-sky-200"
          >
            {translate(locale, 'ui.taskDescriptionSection.edit')}
          </button>
        )}
      </div>
      {editing ? (
        <div className="space-y-2">
          <textarea
            ref={areaRef}
            aria-label={title}
            value={draft}
            rows={5}
            maxLength={8000}
            placeholder={translate(locale, 'taskPlanning.acceptancePlaceholder')}
            onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.stopPropagation();
                setEditing(false);
              }
            }}
            className="w-full resize-y rounded-md border border-tr-border bg-tr-surface px-3 py-2 text-sm text-tr-text-primary outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => setEditing(false)}
              className="rounded-md bg-tr-surface-hover px-3 py-1.5 text-xs font-semibold text-tr-text-secondary"
            >
              {translate(locale, 'taskManagement.cancel')}
            </button>
            <button type="button" disabled={saving} onClick={() => void save()} className="task-primary-button">
              {translate(locale, 'ui.taskDescriptionSection.save')}
            </button>
          </div>
        </div>
      ) : checklist.total > 0 ? (
        <CriteriaChecklist
          lines={checklist.lines}
          saving={saving}
          readOnly={!onSavePlanning}
          onToggle={(line, checked) => void toggle(line, checked)}
        />
      ) : (
        <div className="prose prose-sm max-w-none text-slate-700 dark:prose-invert dark:text-slate-300">
          <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} urlTransform={safeMarkdownUrlTransform}>
            {criteria}
          </ReactMarkdown>
        </div>
      )}
    </section>
  );
}

function CriteriaChecklist({
  lines,
  saving,
  readOnly,
  onToggle,
}: {
  lines: ReturnType<typeof parseCriteria>['lines'];
  saving: boolean;
  readOnly: boolean;
  onToggle: (line: number, checked: boolean) => void;
}) {
  return (
    <ul className="task-criteria-list" aria-busy={saving || undefined}>
      {lines.map(item =>
        item.kind === 'item' ? (
          <li key={item.line}>
            <label className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0"
                checked={item.checked}
                disabled={readOnly || saving}
                onChange={event => onToggle(item.line, event.target.checked)}
              />
              <span className={item.checked ? 'text-slate-400 line-through dark:text-slate-500' : undefined}>
                {item.text}
              </span>
            </label>
          </li>
        ) : (
          <li key={item.line} className="pt-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
            {item.text.replace(/^#+\s*/, '').replace(/\*\*/g, '')}
          </li>
        ),
      )}
    </ul>
  );
}
