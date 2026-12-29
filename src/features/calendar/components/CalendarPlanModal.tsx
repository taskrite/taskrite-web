import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import React from 'react';
import type { CalendarEventPayload, CalendarTaskItem, ProductUserOption } from '../types';
import { codeLabel, type CalendarCodeGroup, type CalendarCopy } from '../utils/copy';
import { validateCalendarPlan } from '../utils/scheduling';
import CalendarDialog from './CalendarDialog';
import CalendarDepartmentSelector from './CalendarDepartmentSelector';
import CalendarParticipantPicker from './CalendarParticipantPicker';
import PlanScheduleFields from './PlanScheduleFields';
import RelatedTaskPicker from './RelatedTaskPicker';
import './calendarWorkspace.css';

export type CalendarPlanModalProps = {
  theme: 'light' | 'dark';
  copy: CalendarCopy;
  open: boolean;
  onClose: () => void;
  onSubmit: () => void;
  saving: boolean;
  editing: boolean;
  form: CalendarEventPayload;
  setForm: React.Dispatch<React.SetStateAction<CalendarEventPayload>>;
  tasks: CalendarTaskItem[];
  users: ProductUserOption[];
  eventTypes: string[];
  visibilityOptions: string[];
  priorityOptions: string[];
  statusOptions: string[];
  submitError?: string | null;
  directoryError?: string;
  onRetryDirectory?: () => void;
};

// Minutes before the start; each has its own `reminder…` text.
const REMINDER_PRESETS = [5, 15, 30, 60, 1440] as const;
const COLOR_PRESETS = ['#2563eb', '#7c3aed', '#059669', '#d97706', '#dc2626'];

export default function CalendarPlanModal(props: CalendarPlanModalProps) {
  const { copy, open, form, setForm, users, tasks, saving, editing } = props;
  const tr = copy.localeCode.startsWith('tr');
  const baseline = React.useRef('');
  const [discard, setDiscard] = React.useState(false);
  React.useEffect(() => {
    if (open) baseline.current = JSON.stringify(form);
    setDiscard(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- baseline is the form as it was when the modal opened
  }, [open]);
  const requestClose = () => {
    if (saving) return;
    if (JSON.stringify(form) !== baseline.current) setDiscard(true);
    else props.onClose();
  };
  const [attempted, setAttempted] = React.useState(false);
  const [advancedOpen, setAdvancedOpen] = React.useState(false);
  React.useEffect(() => {
    if (open) {
      setAttempted(false);
      setAdvancedOpen(false);
    }
  }, [open]);
  const errors = validateCalendarPlan(form);
  const messages: Record<string, string> = {
    title: copy.validationTitle,
    start: copy.validationStart,
    end: copy.validationEnd,
    url: copy.validationUrl,
    reminder: copy.validationReminder,
    reminderPast: copy.validationReminderPast,
    department: copy.validationDepartment,
  };
  const errorFor = (field: keyof typeof errors) =>
    attempted && errors[field] ? (
      <p id={`plan-${field}-error`} className="calendar-field-error" role="alert">
        {messages[errors[field]!]}
      </p>
    ) : null;
  const errorProps = (field: keyof typeof errors) => ({
    'aria-invalid': attempted && !!errors[field],
    'aria-describedby': attempted && errors[field] ? `plan-${field}-error` : undefined,
  });
  const update = <K extends keyof CalendarEventPayload>(key: K, value: CalendarEventPayload[K]) =>
    setForm(current => ({ ...current, [key]: value }));
  const submit = () => {
    if (saving) return;
    setAttempted(true);
    if (errors.reminderMinutes || errors.departmentId) setAdvancedOpen(true);
    if (Object.keys(errors).length === 0) props.onSubmit();
  };
  const select = (key: CalendarCodeGroup, label: string, options: string[]) => (
    <label>
      <span>{label}</span>
      <select value={form[key] || ''} onChange={event => update(key, event.target.value)}>
        {!form[key] && <option value="">—</option>}
        {form[key] && !options.includes(form[key]!) && <option value={form[key]!}>{form[key]}</option>}
        {options.map(value => (
          <option key={value} value={value}>
            {codeLabel(copy, key, value)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <CalendarDialog
        theme={props.theme}
        open={open}
        title={editing ? copy.updateEvent : copy.createEvent}
        closeLabel={copy.close}
        calendarLabel={copy.calendarLabel}
        busy={saving}
        onClose={requestClose}
        footer={
          <>
            <span className="calendar-muted">
              {copy.timezoneLabel}: {Intl.DateTimeFormat().resolvedOptions().timeZone}
            </span>
            <div>
              <EnterpriseButton theme={props.theme} disabled={saving} onClick={requestClose}>
                {copy.cancel}
              </EnterpriseButton>
              <EnterpriseButton theme={props.theme} variant="primary" busy={saving} onClick={submit}>
                {saving ? copy.savingPlan : editing ? copy.updateEvent : copy.createEvent}
              </EnterpriseButton>
            </div>
          </>
        }
      >
        <fieldset disabled={saving} className="calendar-plan-fields">
          {props.submitError && (
            <p role="alert" className="calendar-form-error">
              {props.submitError}
            </p>
          )}
          <label className="calendar-plan-title-field">
            <span>{copy.formTitle} *</span>
            <input
              value={form.title}
              required
              autoFocus
              {...errorProps('title')}
              onChange={event => update('title', event.target.value)}
              placeholder={copy.titlePlaceholder}
            />
            {errorFor('title')}
          </label>
          <label>
            <span>{copy.formDescription}</span>
            <textarea
              value={form.description || ''}
              onChange={event => update('description', event.target.value)}
              rows={2}
              placeholder={copy.descriptionPlaceholder}
            />
          </label>
          <PlanScheduleFields
            copy={copy}
            form={form}
            setForm={setForm}
            disabled={saving}
            errorFor={errorFor}
            errorProps={errorProps}
          />
          {props.directoryError && (
            <div role="alert" className="calendar-inline-notice">
              {props.directoryError}{' '}
              <button type="button" className="calendar-button" onClick={props.onRetryDirectory}>
                {copy.retry}
              </button>
            </div>
          )}
          <CalendarParticipantPicker
            key={String(open)}
            theme={props.theme}
            copy={copy}
            users={users}
            value={form.participantUserIds}
            onChange={ids => update('participantUserIds', ids)}
            disabled={saving}
          />
          <section className="calendar-plan-section">
            <div className="calendar-form-grid">
              <label>
                <span>{copy.formLocation}</span>
                <input value={form.location || ''} onChange={event => update('location', event.target.value)} />
              </label>
              <label>
                <span>{copy.formMeetingUrl}</span>
                <input
                  type="url"
                  {...errorProps('meetingUrl')}
                  value={form.meetingUrl || ''}
                  onChange={event => update('meetingUrl', event.target.value)}
                  placeholder="https://"
                />
                {errorFor('meetingUrl')}
              </label>
            </div>
          </section>
          <details
            className="calendar-advanced-fields"
            open={advancedOpen}
            onToggle={event => setAdvancedOpen(event.currentTarget.open)}
          >
            <summary>{copy.advancedOptions}</summary>
            <div className="calendar-form-grid">
              {select('visibility', copy.formVisibility, props.visibilityOptions)}
              {form.visibility === 'Department' && (
                <div>
                  <CalendarDepartmentSelector
                    productId={form.productId}
                    value={form.departmentId}
                    onChange={value => update('departmentId', value)}
                    tr={!!tr}
                  />
                  {errorFor('departmentId')}
                </div>
              )}
              {select('priority', copy.formPriority, props.priorityOptions)}
              {select('status', copy.formStatus, props.statusOptions)}
              {select('eventType', copy.eventType, props.eventTypes)}
              <RelatedTaskPicker
                theme={props.theme}
                copy={copy}
                tasks={tasks}
                value={form.relatedTaskId ?? null}
                onChange={id => update('relatedTaskId', id)}
                disabled={saving}
              />
              <label>
                <span>{copy.formReminder}</span>
                <input
                  {...errorProps('reminderMinutes')}
                  list="plan-reminder-presets"
                  type="number"
                  min={0}
                  step={1}
                  value={form.reminderMinutes ?? ''}
                  onChange={event =>
                    update('reminderMinutes', event.target.value === '' ? null : Number(event.target.value))
                  }
                />
                <datalist id="plan-reminder-presets">
                  {REMINDER_PRESETS.map(minutes => (
                    <option key={minutes} value={minutes}>
                      {copy[`reminder${minutes}`]}
                    </option>
                  ))}
                </datalist>
                {errorFor('reminderMinutes')}
              </label>
              <label>
                <span>{copy.formColor}</span>
                <span className="calendar-color-options">
                  {COLOR_PRESETS.map(color => (
                    <button
                      type="button"
                      key={color}
                      aria-label={`${copy.formColor}: ${color}`}
                      aria-pressed={form.color === color}
                      style={{ '--calendar-event-color': color } as React.CSSProperties}
                      onClick={() => update('color', color)}
                    />
                  ))}
                </span>
                <input
                  aria-label={copy.customColor}
                  type="color"
                  value={form.color || COLOR_PRESETS[0]}
                  onChange={event => update('color', event.target.value)}
                />
              </label>
            </div>
          </details>
        </fieldset>
      </CalendarDialog>
      <ConfirmationDialog
        open={discard && open}
        theme={props.theme}
        title={copy.unsavedTitle}
        description={copy.unsavedDescription}
        objectName={form.title}
        confirmLabel={copy.discardChanges}
        onCancel={() => setDiscard(false)}
        onConfirm={async () => {
          if (!saving) props.onClose();
        }}
      />
    </>
  );
}
