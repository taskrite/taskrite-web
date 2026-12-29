import React from 'react';
import clsx from 'clsx';
import { TimePicker } from '@/components/ui/DatePicker';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ClockworkFormData } from '../formTypes';
import type { ThemeMode } from '../types';
import { calculateHours } from '../utils/dateTime';
import { formatClock } from '../utils/workload';
import { addMinutes, parseDurationInput } from '../utils/worklogForm';
import { FieldError } from './ClockworkShared';

type EntryMode = 'range' | 'duration';

const ERROR_ID = 'clockwork-duration-error';

/**
 * When the work was done: a start and an end, or a start and a duration that the end follows from.
 * Every opening of the dialog starts with a range, because a closed dialog unmounts its fields.
 */
export function WorklogTimeFields({
  theme,
  formData,
  error,
  disabled,
  inputClassName,
  onChange,
}: {
  theme: ThemeMode;
  formData: ClockworkFormData;
  error?: string;
  disabled: boolean;
  inputClassName: string;
  onChange: (value: ClockworkFormData) => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  const [mode, setMode] = React.useState<EntryMode>('range');
  const [durationText, setDurationText] = React.useState('');

  const labelClass = clsx('mb-1 block text-xs font-medium', workspace.textSecondary);
  const pickerClass = (invalid: boolean) => clsx('h-10', invalid && 'border-rose-400');
  const durationInvalid = durationText.trim() !== '' && parseDurationInput(durationText) === null;

  const switchToDuration = () => {
    const hours = calculateHours(formData.startTime, formData.endTime);
    setMode('duration');
    setDurationText(hours > 0 ? formatClock(hours) : '');
  };
  const changeDuration = (value: string) => {
    setDurationText(value);
    const minutes = parseDurationInput(value);
    if (minutes) onChange({ ...formData, endTime: addMinutes(formData.startTime, minutes) });
  };
  const changeStartKeepingDuration = (startTime: string) => {
    const minutes = parseDurationInput(durationText);
    onChange({ ...formData, startTime, endTime: minutes ? addMinutes(startTime, minutes) : formData.endTime });
  };

  const startField = (invalid: boolean, onStart: (startTime: string) => void) => (
    <div role="group" aria-label={t('clockwork.ui.start')}>
      <span className={labelClass}>{t('clockwork.ui.start')}</span>
      <TimePicker
        aria-label={t('clockwork.ui.start')}
        minuteStep={1}
        disabled={disabled}
        value={formData.startTime}
        onChange={onStart}
        className={pickerClass(invalid)}
      />
    </div>
  );

  return (
    <>
      <div role="group" aria-label={t('clockworkRedesign.entryMode')} className="cw-segmented cw-entry-mode">
        <button type="button" aria-pressed={mode === 'duration'} disabled={disabled} onClick={switchToDuration}>
          {t('clockworkRedesign.enterDuration')}
        </button>
        <button type="button" aria-pressed={mode === 'range'} disabled={disabled} onClick={() => setMode('range')}>
          {t('clockworkRedesign.startAndEnd')}
        </button>
      </div>
      {mode === 'duration' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {startField(false, changeStartKeepingDuration)}
          <label data-clockwork-end>
            <span className={labelClass}>{t('clockwork.ui.duration')}</span>
            <input
              aria-label={t('clockwork.ui.duration')}
              value={durationText}
              onChange={event => changeDuration(event.target.value)}
              disabled={disabled}
              inputMode="decimal"
              placeholder="1:30"
              aria-invalid={durationInvalid || Boolean(error)}
              aria-describedby="clockwork-duration-hint"
              className={clsx(
                inputClassName,
                'h-10 font-semibold tabular-nums',
                (durationInvalid || error) && 'border-rose-400',
              )}
            />
            <span id="clockwork-duration-hint" className={clsx('mt-1 block text-xs', workspace.textSecondary)}>
              {durationInvalid
                ? t('clockworkRedesign.durationInvalid')
                : t('clockworkRedesign.durationSavedAs', { start: formData.startTime, end: formData.endTime })}
            </span>
            <FieldError id={ERROR_ID} message={error} />
          </label>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {startField(Boolean(error), startTime => onChange({ ...formData, startTime }))}
          <div
            data-clockwork-end
            role="group"
            aria-label={t('clockwork.ui.end')}
            aria-describedby={error ? ERROR_ID : undefined}
          >
            <span className={labelClass}>{t('clockwork.ui.end')}</span>
            <TimePicker
              aria-label={t('clockwork.ui.end')}
              minuteStep={1}
              disabled={disabled}
              value={formData.endTime}
              onChange={endTime => onChange({ ...formData, endTime })}
              className={pickerClass(Boolean(error))}
            />
            <FieldError id={ERROR_ID} message={error} />
          </div>
        </div>
      )}
    </>
  );
}
