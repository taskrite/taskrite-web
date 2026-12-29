import React from 'react';
import { addMinutes, format, parseISO } from 'date-fns';
import { DateInput, TimePicker } from '@/components/ui/DatePicker';
import { getDatePickerLocale } from '@/lib/format/localeFormatting';
import type { CalendarEventPayload } from '../types';
import type { CalendarCopy } from '../utils/copy';
import { moveStartKeepingDuration } from '../utils/scheduling';

type MomentKey = 'startDateTime' | 'endDateTime';

// One-click durations for timed plans: the end follows from the start.
const QUICK_DURATIONS = [30, 60, 90, 120];
const DEFAULT_TIME = '09:00';

const datePart = (value: string) => value.slice(0, 10);
const timePart = (value: string) => value.slice(11, 16);
const endAfter = (start: string, minutes: number) => format(addMinutes(parseISO(start), minutes), "yyyy-MM-dd'T'HH:mm");

/** When a plan takes place: whole days, or a start and an end with one-click durations. */
export default function PlanScheduleFields({
  copy,
  form,
  setForm,
  disabled,
  errorFor,
  errorProps,
}: {
  copy: CalendarCopy;
  form: CalendarEventPayload;
  setForm: React.Dispatch<React.SetStateAction<CalendarEventPayload>>;
  disabled: boolean;
  errorFor: (field: MomentKey) => React.ReactNode;
  errorProps: (field: MomentKey) => React.AriaAttributes;
}) {
  const locale = getDatePickerLocale(copy.localeCode);
  const setMoment = (key: MomentKey, value: string) => setForm(current => ({ ...current, [key]: value }));
  // Changing the start of a timed plan keeps its duration; the end only moves on its own when edited directly.
  const setTimedMoment = (key: MomentKey, value: string) => {
    if (key === 'endDateTime') setMoment(key, value);
    else setForm(current => ({ ...current, ...moveStartKeepingDuration(current, value) }));
  };
  const durationLabel = (minutes: number) =>
    minutes < 60
      ? copy.durationMinutes.replace('{count}', String(minutes))
      : copy.durationHours.replace('{count}', (minutes / 60).toLocaleString(copy.localeCode));

  const renderDay = (key: MomentKey, label: string) => (
    <DateInput
      showLeadingIcon={false}
      required
      {...errorProps(key)}
      id={`plan-${key}`}
      aria-label={label}
      value={datePart(form[key])}
      // The hidden time is kept, so switching "all day" off again restores it.
      onChange={value => setMoment(key, value ? `${value}${form[key].slice(10) || 'T00:00'}` : '')}
      locale={locale}
    />
  );

  const renderDayAndTime = (key: MomentKey, label: string) => (
    <div className="calendar-datetime-pair">
      <DateInput
        showLeadingIcon={false}
        required
        {...errorProps(key)}
        id={`plan-${key}`}
        aria-label={`${label} · ${copy.formDate}`}
        value={datePart(form[key])}
        onChange={value => setTimedMoment(key, value ? `${value}T${timePart(form[key]) || DEFAULT_TIME}` : '')}
        locale={locale}
      />
      <TimePicker
        className="calendar-time-picker"
        aria-label={`${label} · ${copy.formTime}`}
        value={timePart(form[key]) || DEFAULT_TIME}
        minuteStep={15}
        disabled={disabled}
        onChange={time => setTimedMoment(key, `${datePart(form[key]) || datePart(form.startDateTime)}T${time}`)}
      />
    </div>
  );

  return (
    <section className="calendar-plan-section">
      <div className="calendar-section-heading">
        <h3>{copy.schedule}</h3>
        <label className="calendar-inline-check">
          <input
            type="checkbox"
            checked={form.allDay}
            onChange={event => {
              const { checked } = event.target;
              setForm(current => ({ ...current, allDay: checked }));
            }}
          />
          {copy.formAllDay}
        </label>
      </div>
      <div className="calendar-form-grid">
        {(
          [
            ['startDateTime', copy.formStart],
            ['endDateTime', copy.formEnd],
          ] as const
        ).map(([key, label]) => (
          <div key={key}>
            <label htmlFor={`plan-${key}`}>{label} *</label>
            {form.allDay ? renderDay(key, label) : renderDayAndTime(key, label)}
            {errorFor(key)}
          </div>
        ))}
      </div>
      {!form.allDay && form.startDateTime ? (
        <div className="calendar-duration-row" role="group" aria-label={copy.formDuration}>
          <span>{copy.formDuration}</span>
          {QUICK_DURATIONS.map(minutes => {
            const end = endAfter(form.startDateTime, minutes);
            return (
              <button
                key={minutes}
                type="button"
                className="calendar-duration-chip"
                aria-pressed={form.endDateTime === end}
                onClick={() => setMoment('endDateTime', end)}
              >
                {durationLabel(minutes)}
              </button>
            );
          })}
        </div>
      ) : null}
    </section>
  );
}
