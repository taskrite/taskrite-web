import React from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import { startOfMonth } from 'date-fns';
import { CalendarPopover } from './datePicker/CalendarPopover';
import {
  displayDate,
  formatDateOnly,
  formatDateTimeLocal,
  isOutsideRange,
  parseDateOnly,
  parseDateTimeLocal,
} from './datePicker/dateValues';
import { isTurkishLocale, pickerText } from './datePicker/pickerText';
import { usePopoverPosition } from './datePicker/usePopoverPosition';

export { TimePicker } from './datePicker/TimePicker';
export { formatDateOnly, formatDateTimeLocal, parseDateOnly, parseDateTimeLocal };

/** react-datepicker options that callers still pass. This picker has one format and one placement, so it ignores them. */
type IgnoredReactDatePickerProps = {
  selectsStart?: boolean;
  selectsEnd?: boolean;
  timeFormat?: string;
  dateFormat?: string;
  popperPlacement?: string;
  withPortal?: boolean;
};

type DatePickerProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'selected' | 'value' | 'min' | 'max' | 'type'
> &
  IgnoredReactDatePickerProps & {
    selected?: Date | null;
    onChange?: (date: Date | null) => void;
    minDate?: Date;
    maxDate?: Date;
    startDate?: Date;
    endDate?: Date;
    isClearable?: boolean;
    showTimeSelect?: boolean;
    showLeadingIcon?: boolean;
    calendarButtonLabel?: string;
    timeIntervals?: number;
    placeholderText?: string;
    locale?: unknown;
    calendarClassName?: string;
    popperClassName?: string;
    wrapperClassName?: string;
    onClickOutside?: () => void;
    onCalendarClose?: () => void;
    open?: boolean;
    portalContainerRef?: React.RefObject<HTMLElement | null>;
  };

type DateInputProps = Omit<DatePickerProps, 'selected' | 'onChange' | 'value'> & {
  value?: string | null;
  onChange?: (value: string) => void;
};

type DateTimePickerProps = Omit<DateInputProps, 'onChange'> & {
  value?: string | null;
  onChange?: (value: string) => void;
  minuteStep?: number;
};

function CalendarIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  );
}

const inputClass =
  'h-10 w-full rounded-md border border-slate-300 bg-white pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 disabled:cursor-not-allowed disabled:opacity-60 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500';

/** Closes the calendar on Escape and when the pointer or the focus moves outside the picker. */
function useDismissOnLeave({
  open,
  containers,
  close,
  onClickOutside,
}: {
  open: boolean;
  containers: [React.RefObject<HTMLElement | null>, React.RefObject<HTMLElement | null>];
  close: () => void;
  onClickOutside?: () => void;
}) {
  const [inputRef, calendarRef] = containers;
  React.useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const isInside = (event: Event) => {
      const target = event.target as Node;
      return inputRef.current?.contains(target) || calendarRef.current?.contains(target);
    };
    const handlePointerDown = (event: MouseEvent) => {
      if (isInside(event)) return;
      onClickOutside?.();
      close();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    // Tabbing to another field closes the calendar so it never stays open over the fields around it.
    const handleFocusIn = (event: FocusEvent) => {
      if (isInside(event)) return;
      close();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('focusin', handleFocusIn);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('focusin', handleFocusIn);
    };
  }, [calendarRef, close, inputRef, onClickOutside, open]);
}

const DatePicker = React.forwardRef<HTMLInputElement, DatePickerProps>(function DatePicker(
  {
    selected,
    portalContainerRef,
    onChange,
    minDate,
    maxDate,
    isClearable,
    showTimeSelect,
    // One calendar affordance per field: the trailing button opens the picker, so the decorative leading icon is opt-in.
    showLeadingIcon = false,
    calendarButtonLabel,
    timeIntervals = 15,
    placeholderText,
    wrapperClassName,
    className,
    disabled,
    onBlur,
    onFocus,
    name,
    id,
    locale,
    calendarClassName,
    popperClassName,
    onClickOutside,
    onCalendarClose,
    open: controlledOpen,
    startDate,
    endDate,
    'aria-label': ariaLabel,
    'aria-describedby': ariaDescribedBy,
    'aria-invalid': ariaInvalid,
  },
  ref,
) {
  const isTurkish = isTurkishLocale(locale);
  const text = pickerText(isTurkish);
  const inputLabel = ariaLabel || placeholderText || text.datePlaceholder;
  const wrapperRef = React.useRef<HTMLSpanElement | null>(null);
  const popoverRef = React.useRef<HTMLDivElement | null>(null);
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false);
  const [viewMonth, setViewMonth] = React.useState(() => startOfMonth(selected ?? new Date()));
  const [draft, setDraft] = React.useState(displayDate(selected));
  const [invalid, setInvalid] = React.useState(false);
  const open = controlledOpen ?? uncontrolledOpen;
  const popoverStyle = usePopoverPosition(wrapperRef, open, popoverRef);

  const close = React.useCallback(() => {
    if (controlledOpen == null) setUncontrolledOpen(false);
    onCalendarClose?.();
  }, [controlledOpen, onCalendarClose]);

  React.useEffect(() => {
    setDraft(displayDate(selected));
    if (selected) setViewMonth(startOfMonth(selected));
    setInvalid(false);
  }, [selected]);

  useDismissOnLeave({ open, containers: [wrapperRef, popoverRef], close, onClickOutside });

  const commit = (date: Date | null, keepOpen = false) => {
    if (date && isOutsideRange(date, minDate, maxDate)) return;
    onChange?.(date);
    setDraft(displayDate(date));
    setInvalid(false);
    if (!keepOpen && !showTimeSelect) close();
  };

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const value = event.currentTarget.value;
    setDraft(value);
    if (!value.trim()) {
      setInvalid(false);
      if (isClearable) onChange?.(null);
      return;
    }
    const parsed = parseDateOnly(value);
    if (parsed && !isOutsideRange(parsed, minDate, maxDate)) {
      setInvalid(false);
      onChange?.(parsed);
      setViewMonth(startOfMonth(parsed));
      return;
    }
    setInvalid(true);
  };

  const calendar = open ? (
    <CalendarPopover
      ref={popoverRef}
      style={popoverStyle}
      className={clsx(calendarClassName, popperClassName)}
      isTurkish={isTurkish}
      text={text}
      month={viewMonth}
      onMonthChange={setViewMonth}
      selected={selected}
      minDate={minDate}
      maxDate={maxDate}
      rangeStart={startDate}
      rangeEnd={endDate}
      showTimeSelect={Boolean(showTimeSelect)}
      timeIntervals={timeIntervals}
      isClearable={isClearable}
      onCommit={commit}
      onClose={close}
    />
  ) : null;

  return (
    <span ref={wrapperRef} className={clsx('relative inline-flex w-full', wrapperClassName)}>
      {showLeadingIcon && (
        <span className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-slate-400">
          <CalendarIcon />
        </span>
      )}
      <input
        ref={ref}
        id={id}
        name={name}
        type="text"
        inputMode="numeric"
        value={draft}
        placeholder={placeholderText || text.datePlaceholder}
        disabled={disabled}
        aria-label={inputLabel}
        aria-invalid={ariaInvalid || invalid || undefined}
        aria-describedby={ariaDescribedBy}
        className={clsx(
          inputClass,
          showLeadingIcon ? 'pl-9' : 'pl-3',
          'tr-date-input',
          !showLeadingIcon && 'tr-date-input--no-icon',
          className,
          invalid && 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15',
        )}
        onFocus={event => {
          onFocus?.(event);
          if (controlledOpen == null) setUncontrolledOpen(true);
        }}
        onBlur={onBlur}
        onChange={handleInputChange}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={calendarButtonLabel ?? text.openCalendar(inputLabel)}
        className="absolute right-2 top-1/2 z-10 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:pointer-events-none dark:hover:bg-slate-800 dark:hover:text-slate-200"
        onClick={() => {
          if (controlledOpen == null) setUncontrolledOpen(current => !current);
        }}
      >
        <CalendarIcon />
      </button>
      {typeof document !== 'undefined' && calendar
        ? createPortal(calendar, portalContainerRef?.current ?? document.body)
        : calendar}
    </span>
  );
});

export function DateInput({ value, onChange, ...props }: DateInputProps) {
  return <DatePicker {...props} selected={parseDateOnly(value)} onChange={date => onChange?.(formatDateOnly(date))} />;
}

export function DateTimePicker({ value, onChange, minuteStep = 15, ...props }: DateTimePickerProps) {
  const selected = parseDateTimeLocal(value);
  return (
    <DatePicker
      {...props}
      selected={selected}
      showTimeSelect
      timeIntervals={minuteStep}
      onChange={date => onChange?.(formatDateTimeLocal(date))}
    />
  );
}

export default DatePicker;
