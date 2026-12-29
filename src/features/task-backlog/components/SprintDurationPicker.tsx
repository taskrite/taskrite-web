import React from 'react';
import { translate } from '@/i18n';

const WEEK_KEYS = ['oneWeek', 'twoWeeks', 'threeWeeks', 'fourWeeks'] as const;
export type SprintDuration = number | 'custom';

/**
 * Sprint length as one row of choices (1–4 weeks or a custom end date) instead of a dropdown,
 * so the common two-week sprint is one click and the options are visible at a glance.
 */
export function SprintDurationPicker({
  value,
  onChange,
  label,
  locale,
  name,
  disabled,
}: {
  value: SprintDuration;
  onChange: (value: SprintDuration) => void;
  label: string;
  locale: string;
  name: string;
  disabled?: boolean;
}) {
  const options: Array<{ value: SprintDuration; label: string }> = [
    ...WEEK_KEYS.map((key, index) => ({
      value: index + 1,
      label: translate(locale, `auto.taskBacklogPlanner_${key}`),
    })),
    { value: 'custom', label: translate(locale, 'auto.taskBacklogPlanner_customDate') },
  ];
  return (
    <fieldset className="sprint-duration-picker" disabled={disabled}>
      <legend>{label}</legend>
      <div className="sprint-duration-options">
        {options.map(option => (
          <label key={String(option.value)} className={value === option.value ? 'is-selected' : undefined}>
            <input
              type="radio"
              name={name}
              value={String(option.value)}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
