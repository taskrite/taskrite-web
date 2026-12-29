import type { ClockworkFormData, ClockworkFormErrors } from '../formTypes';
import type { TimeEntry, TimeEntryPayload, Translate } from '../types';
import { calculateHours, extractDateOnly, getTodayLocalDate } from './dateTime';
import { getClockworkEntryMinutes } from './model';

const DEFAULT_START = '09:00';
const DEFAULT_END = '10:00';
const MAX_HOURS = 24;
const LAST_MINUTE_OF_DAY = 23 * 60 + 59;

export const defaultFormData = (): ClockworkFormData => ({
  task: '',
  category: 'development',
  date: getTodayLocalDate(),
  notes: '',
  startTime: DEFAULT_START,
  endTime: DEFAULT_END,
});

export function formDataFrom(entry: TimeEntry): ClockworkFormData {
  return {
    task: entry.task,
    taskId: entry.taskId ?? null,
    category: entry.category,
    date: extractDateOnly(entry.date),
    notes: entry.notes ?? '',
    startTime: entry.startTime || DEFAULT_START,
    endTime: entry.endTime || DEFAULT_END,
  };
}

/** The same work again: logged for today, at the default time. */
export function duplicateFormData(entry: TimeEntry): ClockworkFormData {
  const { date, startTime, endTime } = defaultFormData();
  return { ...formDataFrom(entry), date, startTime, endTime };
}

export function validateWorklogForm(form: ClockworkFormData, hasProduct: boolean, t: Translate): ClockworkFormErrors {
  const errors: ClockworkFormErrors = {};
  if (!form.task.trim()) errors.task = t('clockworkWave.taskRequired');
  if (!hasProduct) errors.product = t('clockworkWave.selectProduct');
  if (!form.date) errors.date = t('clockworkWave.dateRequired');
  const hours = calculateHours(form.startTime, form.endTime);
  if (!Number.isFinite(hours) || hours <= 0) errors.duration = t('clockworkWave.endAfterStart');
  else if (hours > MAX_HOURS) errors.duration = t('clockworkWave.durationLimit');
  return errors;
}

/** `editing` keeps the project and linked task of a worklog that is changed. */
export function worklogPayload(
  form: ClockworkFormData,
  product: { id: number | null; name: string | null | undefined },
  editing: TimeEntry | null,
): TimeEntryPayload {
  return {
    productId: Number(product.id),
    taskId: form.taskId ?? editing?.taskId,
    project: editing?.project || product.name,
    task: form.task.trim(),
    category: form.category,
    hours: calculateHours(form.startTime, form.endTime),
    date: form.date,
    notes: form.notes,
    startTime: form.startTime,
    endTime: form.endTime,
  };
}

/** "1:30", "1.5" or "1,5" → minutes; null when it cannot be read. */
export function parseDurationInput(value: string) {
  const text = value.trim();
  if (!text) return null;
  const clock = /^(\d{1,2}):(\d{1,2})$/.exec(text);
  if (clock) {
    const minutes = Number(clock[1]) * 60 + Number(clock[2]);
    return Number(clock[2]) < 60 && minutes > 0 ? minutes : null;
  }
  const hours = Number(text.replace(',', '.'));
  return Number.isFinite(hours) && hours > 0 ? Math.round(hours * 60) : null;
}

export function minutesToClock(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** A worklog lives on one day, so the result stops at 23:59. */
export function addMinutes(time: string, minutes: number) {
  return minutesToClock(Math.min(LAST_MINUTE_OF_DAY, getClockworkEntryMinutes(time) + minutes));
}
