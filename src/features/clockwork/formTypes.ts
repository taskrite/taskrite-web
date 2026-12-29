import type { TimeEntry } from './types';

export type ClockworkFormData = {
  task: string;
  /** Linked task when the entry was picked from the task search; free-text entries have none. */
  taskId?: number | null;
  category: TimeEntry['category'];
  date: string;
  notes: string;
  startTime: string;
  endTime: string;
};

export type ClockworkFormErrors = Partial<Record<keyof ClockworkFormData | 'product' | 'duration', string>>;
