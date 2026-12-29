import clsx from 'clsx';
import { padTimePart } from './dateValues';

type TimePickerProps = {
  value?: string;
  onChange: (value: string) => void;
  minuteStep?: number;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
};

const HOURS = Array.from({ length: 24 }, (_, hour) => padTimePart(hour));

function minuteOptions(step: number) {
  return Array.from({ length: Math.ceil(60 / step) }, (_, index) => index * step)
    .filter(minute => minute < 60)
    .map(padTimePart);
}

function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

export function TimePicker({
  value = '',
  onChange,
  minuteStep = 15,
  disabled,
  className,
  'aria-label': ariaLabel,
}: TimePickerProps) {
  const [hour = '09', minute = '00'] = value.split(':');
  return (
    <div
      className={clsx(
        'flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950',
        className,
      )}
    >
      <span className="text-slate-400">
        <ClockIcon />
      </span>
      <select
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel} hour` : 'Hour'}
        value={hour || '09'}
        onChange={event => onChange(`${event.target.value}:${minute || '00'}`)}
        className="min-w-0 flex-1 bg-transparent outline-none"
      >
        {HOURS.map(item => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
      <span className="text-slate-400">:</span>
      <select
        disabled={disabled}
        aria-label={ariaLabel ? `${ariaLabel} minute` : 'Minute'}
        value={minute || '00'}
        onChange={event => onChange(`${hour || '09'}:${event.target.value}`)}
        className="min-w-0 flex-1 bg-transparent outline-none"
      >
        {minuteOptions(minuteStep).map(item => (
          <option key={item} value={item}>
            {item}
          </option>
        ))}
      </select>
    </div>
  );
}
