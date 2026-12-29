import React from 'react';
import clsx from 'clsx';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isAfter,
  isBefore,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { tr } from 'date-fns/locale/tr';
import { isOutsideRange, padTimePart, withTime } from './dateValues';
import type { pickerText } from './pickerText';
import { weekdayNames } from './pickerText';
import { TimePicker } from './TimePicker';

const DEFAULT_TIME = '09:00';

const panelClass =
  'rounded-lg border border-slate-200 bg-white p-3 shadow-xl shadow-slate-900/12 dark:border-slate-800 dark:bg-slate-950 dark:shadow-black/35';

const actionClass =
  'rounded-md px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:text-slate-300 dark:hover:bg-slate-800';

const iconButtonClass =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100';

function calendarDays(month: Date) {
  return eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });
}

export type CalendarPopoverProps = {
  ref: React.Ref<HTMLDivElement>;
  style: React.CSSProperties;
  className?: string;
  isTurkish: boolean;
  text: ReturnType<typeof pickerText>;
  month: Date;
  onMonthChange: (month: Date) => void;
  selected?: Date | null;
  minDate?: Date;
  maxDate?: Date;
  rangeStart?: Date;
  rangeEnd?: Date;
  showTimeSelect: boolean;
  timeIntervals: number;
  isClearable?: boolean;
  /** `keepOpen` is set for changes that are not the final choice, such as picking the time. */
  onCommit: (date: Date | null, keepOpen?: boolean) => void;
  onClose: () => void;
};

/** The floating month view with optional time selection; the owner decides where it is mounted. */
export function CalendarPopover({
  ref,
  style,
  className,
  isTurkish,
  text,
  month,
  onMonthChange,
  selected,
  minDate,
  maxDate,
  rangeStart,
  rangeEnd,
  showTimeSelect,
  timeIntervals,
  isClearable,
  onCommit,
  onClose,
}: CalendarPopoverProps) {
  const selectDay = (day: Date) => {
    const date = showTimeSelect && selected ? withTime(day, selected.getHours(), selected.getMinutes()) : day;
    onCommit(date, showTimeSelect);
  };
  const selectTime = (time: string) => {
    const [hours, minutes] = time.split(':').map(Number);
    onCommit(withTime(selected ?? new Date(), hours, minutes), true);
  };

  return (
    <div
      data-dialog-popover
      ref={ref}
      style={style}
      className={clsx(panelClass, className)}
      role="dialog"
      aria-modal="false"
    >
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          className={iconButtonClass}
          aria-label={text.previousMonth}
          onClick={() => onMonthChange(addMonths(month, -1))}
        >
          <span aria-hidden="true">&lt;</span>
        </button>
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          {format(month, 'MMMM yyyy', { locale: isTurkish ? tr : undefined })}
        </div>
        <button
          type="button"
          className={iconButtonClass}
          aria-label={text.nextMonth}
          onClick={() => onMonthChange(addMonths(month, 1))}
        >
          <span aria-hidden="true">&gt;</span>
        </button>
      </div>
      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        {weekdayNames(isTurkish).map(day => (
          <div key={day} className="py-1">
            {day}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {calendarDays(month).map(day => {
          const blocked = isOutsideRange(day, minDate, maxDate);
          const selectedDay = selected && isSameDay(day, selected);
          const inRange = rangeStart && rangeEnd && !isBefore(day, rangeStart) && !isAfter(day, rangeEnd);
          return (
            <button
              key={day.toISOString()}
              type="button"
              disabled={blocked}
              aria-pressed={Boolean(selectedDay)}
              onClick={() => selectDay(day)}
              className={clsx(
                'h-9 rounded-md text-sm tabular-nums transition focus:outline-none focus:ring-2 focus:ring-blue-500/25',
                !isSameMonth(day, month) && 'text-slate-400 dark:text-slate-600',
                isSameDay(day, new Date()) && 'font-bold text-blue-700 dark:text-blue-300',
                inRange && 'bg-blue-50 dark:bg-blue-950/40',
                selectedDay && 'bg-blue-600 font-semibold text-white hover:bg-blue-600 dark:text-white',
                !selectedDay && !blocked && 'hover:bg-slate-100 dark:hover:bg-slate-800',
                blocked && 'cursor-not-allowed text-slate-300 line-through dark:text-slate-700',
              )}
            >
              {format(day, 'd')}
            </button>
          );
        })}
      </div>
      {showTimeSelect ? (
        <div className="mt-3 border-t border-slate-200 pt-3 dark:border-slate-800">
          <TimePicker
            value={
              selected ? `${padTimePart(selected.getHours())}:${padTimePart(selected.getMinutes())}` : DEFAULT_TIME
            }
            minuteStep={timeIntervals}
            onChange={selectTime}
          />
        </div>
      ) : null}
      <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 dark:border-slate-800">
        <button type="button" className={actionClass} onClick={() => onCommit(new Date(), showTimeSelect)}>
          {text.today}
        </button>
        <div className="flex gap-1">
          {isClearable ? (
            <button type="button" className={actionClass} onClick={() => onCommit(null)}>
              {text.clear}
            </button>
          ) : null}
          {showTimeSelect ? (
            <button type="button" className={actionClass} onClick={onClose}>
              OK
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
