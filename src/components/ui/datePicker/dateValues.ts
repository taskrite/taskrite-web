import { format, isAfter, isBefore, isSameDay, isValid, parse, setHours, setMinutes } from 'date-fns';

const DISPLAY_FORMAT = 'dd.MM.yyyy';

export function padTimePart(value: number) {
  return String(value).padStart(2, '0');
}

export function formatDateOnly(date: Date | null | undefined) {
  if (!date || !isValid(date)) return '';
  return `${date.getFullYear()}-${padTimePart(date.getMonth() + 1)}-${padTimePart(date.getDate())}`;
}

export function parseDateOnly(value?: string | null) {
  if (!value) return null;
  const isoMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const parsed = new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    return isValid(parsed) ? parsed : null;
  }

  const parsed = parse(value.trim(), DISPLAY_FORMAT, new Date());
  return isValid(parsed) && format(parsed, DISPLAY_FORMAT) === value.trim() ? parsed : null;
}

export function formatDateTimeLocal(date: Date | null | undefined) {
  if (!date || !isValid(date)) return '';
  return `${formatDateOnly(date)}T${padTimePart(date.getHours())}:${padTimePart(date.getMinutes())}`;
}

export function parseDateTimeLocal(value?: string | null) {
  if (!value) return null;
  const [datePart, timePart = '00:00'] = value.split('T');
  const date = parseDateOnly(datePart);
  if (!date) return null;
  const [hours = 0, minutes = 0] = timePart.split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return withTime(date, hours, minutes);
}

/** The text shown in the input; `parseDateOnly` reads the same format back. */
export function displayDate(date: Date | null | undefined) {
  return date && isValid(date) ? format(date, DISPLAY_FORMAT) : '';
}

export function withTime(date: Date, hours: number, minutes: number) {
  return setMinutes(setHours(date, hours), minutes);
}

export function isOutsideRange(date: Date, minDate?: Date, maxDate?: Date) {
  if (minDate && isBefore(date, minDate) && !isSameDay(date, minDate)) return true;
  return Boolean(maxDate && isAfter(date, maxDate) && !isSameDay(date, maxDate));
}
