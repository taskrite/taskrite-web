import type { TimeEntry } from '../types';
import { getClockworkEntryMinutes } from './model';

/** A worklog with a usable time range, in minutes after midnight. */
export type TimedEntry = { entry: TimeEntry; start: number; end: number };

const HOUR = 60;
const DAY_START = 8 * HOUR;
const DAY_END = 19 * HOUR;

export function timedEntries(entries: TimeEntry[]): TimedEntry[] {
  return entries
    .map(entry => ({
      entry,
      start: getClockworkEntryMinutes(entry.startTime),
      end: getClockworkEntryMinutes(entry.endTime),
    }))
    .filter(({ entry, start, end }) => entry.startTime && entry.endTime && end > start);
}

/** First start and last end of the day; null when no worklog has times. */
export function workingSpan(timed: TimedEntry[]) {
  if (timed.length === 0) return null;
  return { first: Math.min(...timed.map(item => item.start)), last: Math.max(...timed.map(item => item.end)) };
}

/** The day strip spans 08:00–19:00 and widens to whole hours when work starts earlier or ends later. */
export function timelineAxis(timed: TimedEntry[]) {
  const span = workingSpan(timed) ?? { first: DAY_START, last: DAY_END };
  const start = Math.min(DAY_START, Math.floor(span.first / HOUR) * HOUR);
  const end = Math.max(DAY_END, Math.ceil(span.last / HOUR) * HOUR);
  const hours = Array.from({ length: (end - start) / HOUR + 1 }, (_, index) => start / HOUR + index);
  return { start, end, hours };
}
