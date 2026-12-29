import React from 'react';
import { DateInput, parseDateOnly } from '@/components/ui/DatePicker';
import { useI18n } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { formatDateSafe } from '@/features/task-management';
import type { SprintDraftForm } from '../hooks/useSprintDraft';
import { createSprintText } from '../utils/backlogText';
import type { SprintDraftField } from '../utils/sprintPlanningModel';
import { SprintCapacityHint } from './SprintCapacityHint';
import { SprintDurationPicker } from './SprintDurationPicker';

/** The form for planning a new sprint. Its state lives in `useSprintDraft`, so a draft survives closing the dialog. */
export function SprintDraftDialog({ productId, form }: { productId: number; form: SprintDraftForm }) {
  const { locale } = useI18n();
  const { theme } = useTheme();
  const workspace = getWorkspaceStyles(theme);
  const sprintText = createSprintText(locale);
  const { draft, updateDraft, endDate, saving, close } = form;

  const isInvalid = (field: SprintDraftField) => form.invalidFields.includes(field);
  const invalidProps = (field: SprintDraftField) => ({
    'aria-invalid': isInvalid(field) || undefined,
    'aria-describedby': isInvalid(field) ? `sprint-error-${field}` : undefined,
  });
  const fieldError = (field: SprintDraftField) =>
    isInvalid(field) ? (
      <span className="sprint-field-error" id={`sprint-error-${field}`} role="alert">
        {sprintText(`${field}Error`)}
      </span>
    ) : null;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      onClick={event => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={form.dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sprint-plan-title"
        aria-busy={saving}
        className={`sprint-dialog max-h-[90dvh] w-full max-w-xl overflow-auto rounded-xl border ${workspace.modal}`}
      >
        <header>
          <h2 id="sprint-plan-title">{sprintText('plan')}</h2>
          <p>{sprintText('planHint')}</p>
        </header>
        <form
          noValidate
          onSubmit={event => {
            event.preventDefault();
            void form.save();
          }}
        >
          <fieldset className="sprint-draft" disabled={saving}>
            <label>
              {sprintText('name')} <small>{sprintText('required')}</small>
              <input
                id="sprint-field-name"
                required
                maxLength={200}
                value={draft.name}
                {...invalidProps('name')}
                onChange={event => updateDraft({ name: event.target.value })}
              />
              {fieldError('name')}
            </label>
            <label>
              {sprintText('goal')}
              <textarea rows={3} value={draft.goal} onChange={event => updateDraft({ goal: event.target.value })} />
            </label>
            <div className="sprint-draft-grid">
              <label>
                {sprintText('start')} <small>{sprintText('required')}</small>
                <DateInput
                  id="sprint-field-start"
                  aria-label={sprintText('start')}
                  value={draft.startDate}
                  {...invalidProps('start')}
                  onChange={startDate => updateDraft({ startDate })}
                />
                {fieldError('start')}
              </label>
              <SprintDurationPicker
                name="backlog-sprint-duration"
                label={sprintText('duration')}
                locale={locale}
                value={draft.durationWeeks}
                onChange={durationWeeks => updateDraft({ durationWeeks })}
              />
              {draft.durationWeeks === 'custom' ? (
                <label>
                  {sprintText('end')} <small>{sprintText('required')}</small>
                  <DateInput
                    id="sprint-field-end"
                    aria-label={sprintText('end')}
                    value={draft.endDate}
                    {...invalidProps('end')}
                    minDate={parseDateOnly(draft.startDate) ?? undefined}
                    onChange={customEndDate => updateDraft({ endDate: customEndDate })}
                  />
                  {fieldError('end')}
                </label>
              ) : (
                <p>
                  {sprintText('calculated')}:{' '}
                  <strong>{endDate ? formatDateSafe(endDate) : sprintText('selectStart')}</strong>
                </p>
              )}
              <label>
                {sprintText('capacity')}
                <input
                  id="sprint-field-capacity"
                  type="number"
                  min={0}
                  value={draft.capacityPoints}
                  {...invalidProps('capacity')}
                  onChange={event => updateDraft({ capacityPoints: event.target.value })}
                />
                {fieldError('capacity')}
                <SprintCapacityHint
                  productId={productId}
                  startDate={draft.startDate || undefined}
                  endDate={endDate || undefined}
                  currentValue={draft.capacityPoints}
                  locale={locale}
                  onApply={points => updateDraft({ capacityPoints: String(points) })}
                />
              </label>
            </div>
            {form.overlappingSprints.length > 0 && (
              <p className="sprint-overlap-warning" role="status">
                {sprintText('overlapWarning', {
                  names: form.overlappingSprints.map(sprint => sprint.name).join(', '),
                })}
              </p>
            )}
            {form.saveError && (
              <p className="sprint-field-error" role="alert">
                {form.saveError}
              </p>
            )}
          </fieldset>
          <footer>
            <button type="button" disabled={saving} onClick={close} className={workspace.buttonSecondary}>
              {sprintText('cancel')}
            </button>
            <button type="submit" disabled={saving} className={workspace.buttonPrimary}>
              {sprintText(saving ? 'saving' : 'plan')}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
