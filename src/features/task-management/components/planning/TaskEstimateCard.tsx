import React from 'react';
import { translate } from '@/i18n';
import { estimateProgress } from '../../utils/planning/estimateProgress';
import { formatEstimate, parseEstimate } from '../../utils/planning/taskPlanning';
import type { InspectorFieldProps, PlanningChanges } from './planningProps';

/** "Estimate and time": time logged against the estimate, with the two estimates editable in place. */
export function TaskEstimateCard({
  selectedTask,
  locale,
  onSavePlanning,
  trackedHours,
  inputClassName,
  Row,
  onMutate,
}: InspectorFieldProps & { trackedHours: number }) {
  const tp = (key: string, params?: Record<string, string>) =>
    translate(locale, `ui.taskPropertiesInspector.${key}`, params);
  const disabled = !onSavePlanning;
  const save = (changes: PlanningChanges) => {
    if (onSavePlanning) onMutate(() => onSavePlanning(changes));
  };
  const original = selectedTask.originalEstimateMinutes ?? null;
  const { spent, remaining, total, over, percent } = estimateProgress({
    trackedHours,
    original,
    remaining: selectedTask.remainingEstimateMinutes,
  });
  const time = (minutes: number) =>
    formatEstimate(minutes, locale) || `0${translate(locale, 'taskPlanning.minuteShort')}`;
  const hintId = React.useId();
  return (
    <section className="task-estimate-card" aria-label={tp('estimateTitle')}>
      <h3>{tp('estimateTitle')}</h3>
      {total != null ? (
        <>
          <div className="task-estimate-figures">
            <span>{tp('spent', { time: time(spent) })}</span>
            <span>{tp('remaining', { time: time(remaining ?? 0) })}</span>
          </div>
          <span
            role="img"
            className="task-estimate-bar"
            data-over={over > 0 || undefined}
            aria-label={tp('estimateProgress', { spent: time(spent), estimate: time(total) })}
          >
            <span style={{ width: `${percent}%` }} />
          </span>
          {over > 0 && <span className="task-estimate-over">{tp('overEstimate', { time: time(over) })}</span>}
        </>
      ) : (
        <p className="task-estimate-empty">
          {spent > 0 ? `${tp('spent', { time: time(spent) })} · ` : ''}
          {tp('noEstimate')}
        </p>
      )}
      <EstimateRow
        Row={Row}
        locale={locale}
        disabled={disabled}
        inputClassName={inputClassName}
        label={translate(locale, 'taskPlanning.originalEstimate')}
        hintId={hintId}
        minutes={original}
        onSave={value => save({ originalEstimateMinutes: value })}
      />
      <EstimateRow
        Row={Row}
        locale={locale}
        disabled={disabled}
        inputClassName={inputClassName}
        label={translate(locale, 'taskPlanning.remainingEstimate')}
        hintId={hintId}
        minutes={selectedTask.remainingEstimateMinutes}
        onSave={value => save({ remainingEstimateMinutes: value })}
      />
      <span id={hintId} className="task-estimate-hint">
        {tp('estimateHint')}
      </span>
    </section>
  );
}

function EstimateRow({
  Row,
  label,
  minutes,
  locale,
  disabled,
  inputClassName,
  hintId,
  onSave,
}: {
  Row: InspectorFieldProps['Row'];
  label: string;
  minutes: number | null | undefined;
  locale: string;
  disabled: boolean;
  inputClassName: string;
  hintId: string;
  onSave: (minutes: number | null) => void;
}) {
  const formatted = formatEstimate(minutes, locale);
  const [draft, setDraft] = React.useState(formatted);
  const [invalid, setInvalid] = React.useState(false);
  React.useEffect(() => {
    setDraft(formatted);
    setInvalid(false);
  }, [formatted]);
  const errorId = React.useId();
  const commit = () => {
    const parsed = parseEstimate(draft);
    if (parsed !== null && !Number.isFinite(parsed)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (parsed === (minutes ?? null)) {
      setDraft(formatted);
      return;
    }
    onSave(parsed);
  };
  return (
    <Row label={label}>
      <input
        type="text"
        inputMode="text"
        aria-label={label}
        disabled={disabled}
        value={draft}
        placeholder={translate(locale, 'ui.taskPropertiesInspector.estimateNotSet')}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? `${errorId} ${hintId}` : hintId}
        className={inputClassName}
        onChange={event => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={event => {
          if (event.key === 'Enter') {
            event.preventDefault();
            commit();
          }
          if (event.key === 'Escape') {
            event.stopPropagation();
            setDraft(formatted);
            setInvalid(false);
          }
        }}
      />
      {invalid && (
        <p
          id={errorId}
          role="alert"
          className="mt-1 text-left text-[11px] font-medium text-rose-600 dark:text-rose-400"
        >
          {translate(locale, 'taskPlanning.estimateInvalid')}
        </p>
      )}
    </Row>
  );
}
