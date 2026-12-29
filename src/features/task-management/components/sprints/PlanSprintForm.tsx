import React from 'react';
import { DateInput, parseDateOnly } from '@/components/ui/DatePicker';
import { SprintDurationPicker } from '@/features/task-backlog/components/SprintDurationPicker';
import {
  getSprintEndDate,
  sprintDraftErrors,
  type SprintDraftField,
} from '@/features/task-backlog/utils/sprintPlanningModel';
import { translate } from '@/i18n';
import { formatDateSafe } from '../../utils/taskDisplay';

export type SprintFormState = {
  name: string;
  goal: string;
  startDate?: string;
  durationWeeks: number | 'custom';
  endDate: string;
  capacityPoints: string;
};

export type PlanSprintFormProps = {
  sprintForm: SprintFormState;
  creatingSprint: boolean;
  openItemsCount: number;
  hasCurrentSprint: boolean;
  /** The form is the second tab next to the active sprint, which already shows that sprint's open work. */
  besideActiveSprint: boolean;
  locale: string;
  onClose: () => void;
  onSprintFormChange: (form: SprintFormState) => void;
  onCreateSprint: () => void;
};

/** Plans the next sprint with the same fields, validation and wording as the Backlog's dialog. */
export function PlanSprintForm({
  sprintForm,
  creatingSprint,
  openItemsCount,
  hasCurrentSprint,
  locale,
  besideActiveSprint,
  onClose,
  onSprintFormChange,
  onCreateSprint,
}: PlanSprintFormProps) {
  const formRef = React.useRef<HTMLFormElement>(null);
  const [invalidFields, setInvalidFields] = React.useState<SprintDraftField[]>([]);
  const t = (key: string) => translate(locale, `sprintWorkspace.${key}`);
  const startDate = sprintForm.startDate ?? '';
  const endDate = getSprintEndDate(startDate, sprintForm.durationWeeks, sprintForm.endDate);
  const update = (patch: Partial<SprintFormState>) => {
    setInvalidFields([]);
    onSprintFormChange({ ...sprintForm, startDate, ...patch });
  };
  const status = (field: SprintDraftField) => ({
    'aria-invalid': invalidFields.includes(field) || undefined,
    'aria-describedby': invalidFields.includes(field) ? `board-sprint-error-${field}` : undefined,
  });
  const error = (field: SprintDraftField) =>
    invalidFields.includes(field) ? (
      <span className="sprint-field-error" id={`board-sprint-error-${field}`} role="alert">
        {t(`${field}Error`)}
      </span>
    ) : null;
  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const fields = sprintDraftErrors(
      { name: sprintForm.name, startDate, capacityPoints: sprintForm.capacityPoints },
      endDate,
    );
    const invalid = fields[0];
    setInvalidFields(fields);
    if (invalid) {
      formRef.current?.querySelector<HTMLElement>(`#board-sprint-field-${invalid}`)?.focus();
      return;
    }
    onCreateSprint();
  };

  return (
    <form ref={formRef} noValidate onSubmit={submit}>
      <fieldset className="sprint-draft" disabled={creatingSprint}>
        <p role="note" className="sprint-manage-plan-note">
          {besideActiveSprint ? (
            translate(locale, 'ui.sprintRolloverModal.planNote')
          ) : (
            <>
              {translate(
                locale,
                hasCurrentSprint
                  ? 'ui.sprintRolloverModal.activeSprintContinues'
                  : 'ui.sprintRolloverModal.noActiveSprint',
              )}
              {' · '}
              {openItemsCount} {translate(locale, 'ui.sprintRolloverModal.openTasks')}
            </>
          )}
        </p>
        <label>
          {t('name')} <small>{t('required')}</small>
          <input
            id="board-sprint-field-name"
            required
            maxLength={200}
            value={sprintForm.name}
            {...status('name')}
            onChange={event => update({ name: event.target.value })}
          />
          {error('name')}
        </label>
        <label>
          {t('goal')}
          <textarea
            rows={3}
            value={sprintForm.goal}
            placeholder={translate(locale, 'ui.sprintRolloverModal.whatShouldSprintAccomplish')}
            onChange={event => update({ goal: event.target.value })}
          />
        </label>
        <div className="sprint-draft-grid">
          <label>
            {t('start')} <small>{t('required')}</small>
            <DateInput
              id="board-sprint-field-start"
              aria-label={t('start')}
              value={startDate}
              {...status('start')}
              onChange={value => update({ startDate: value })}
            />
            {error('start')}
          </label>
          <SprintDurationPicker
            name="board-sprint-duration"
            label={t('duration')}
            locale={locale}
            value={sprintForm.durationWeeks}
            onChange={durationWeeks => update({ durationWeeks })}
          />
          {sprintForm.durationWeeks === 'custom' ? (
            <label>
              {t('end')} <small>{t('required')}</small>
              <DateInput
                id="board-sprint-field-end"
                aria-label={t('end')}
                value={sprintForm.endDate}
                {...status('end')}
                minDate={parseDateOnly(startDate) ?? undefined}
                onChange={value => update({ endDate: value })}
              />
              {error('end')}
            </label>
          ) : (
            <p>
              {t('calculated')}: <strong>{endDate ? formatDateSafe(endDate) : t('selectStart')}</strong>
            </p>
          )}
          <label>
            {t('capacity')}
            <input
              id="board-sprint-field-capacity"
              type="number"
              min={0}
              value={sprintForm.capacityPoints}
              {...status('capacity')}
              onChange={event => update({ capacityPoints: event.target.value })}
            />
            {error('capacity')}
          </label>
        </div>
      </fieldset>
      <footer>
        <button type="button" className="task-column-form-button" disabled={creatingSprint} onClick={onClose}>
          {t('cancel')}
        </button>
        <button type="submit" className="task-column-form-button" data-primary disabled={creatingSprint}>
          {t(creatingSprint ? 'saving' : 'plan')}
        </button>
      </footer>
    </form>
  );
}
