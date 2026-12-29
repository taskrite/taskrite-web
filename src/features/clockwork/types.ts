export interface TimeEntry {
  id: number;
  project: string;
  task: string;
  category: 'development' | 'design' | 'testing' | 'documentation' | 'meeting';
  hours: number;
  date: string;
  notes: string;
  developer: string;
  developerId?: number;
  developerAvatarUrl?: string | null;
  developerProfileImageUrl?: string | null;
  startTime?: string;
  endTime?: string;
  taskId?: number;
  billable?: boolean;
  tags?: string[] | null;
  sprintName?: string | null;
  storyPoints?: number | null;
  workflow?: string | null;
  priority?: string | null;
  linkedBranch?: string | null;
}

export interface Task {
  id: number;
  title: string;
  status: string;
  priority: string;
  storyPoints?: number | null;
  sprintName?: string | null;
  assignee?: string | null;
  dueDate?: string | null;
  workflow?: string | null;
}

export interface RunningTimerState {
  startedAt: string;
  date: string;
  /** Set when the timer was started on a task from its detail. */
  title?: string;
}

export type TimeEntryPayload = {
  productId?: number;
  taskId?: number;
  project?: string | null;
  task: string;
  category: TimeEntry['category'];
  hours: number;
  date: string;
  notes: string;
  startTime: string;
  endTime: string;
};

export type ThemeMode = 'light' | 'dark';
export type WorkCategory = TimeEntry['category'];
export type ClockworkTab = 'my-time' | 'timesheets' | 'team';
export type Translate = (key: string, params?: Record<string, string | number>) => string;
export type FormatDate = (value: string | Date, options?: Intl.DateTimeFormatOptions) => string;
/** First and last day of the worklogs on screen. */
export type WorkPeriod = { start: Date; end: Date };
/** Status is missing when the request never got an answer. */
export type RequestFailure = { status?: number };
export type PeriodTotals = { hours: number; billableHours: number };
