import { calendarDay, localDayKey, parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { Priority, Status, Todo } from '../types';

export type FocusFilter = 'all' | 'today' | 'overdue' | 'upcoming' | 'completed' | 'completedToday' | 'inProgress';
export type TodoSort = 'recent' | 'priority' | 'dueDate' | 'title' | 'status';

const DAY_MS = 86_400_000;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Deadlines are calendar dates; they name a day, not a moment. */
export function calendarDate(value: string): boolean {
  if (!DATE_ONLY.test(value)) return false;
  const epoch = Date.parse(value);
  return Number.isFinite(epoch) && new Date(epoch).toISOString().slice(0, 10) === value && !value.startsWith('0000-');
}

export function deadlineDays(dueDate: string | undefined, now: Date | string = new Date()): number | null {
  if (!dueDate) return null;
  const day = calendarDay(dueDate);
  const due = calendarDate(day) ? day : '';
  const today = typeof now === 'string' ? now : localDayKey(now);
  const difference = (Date.parse(due) - Date.parse(today)) / DAY_MS;
  return Number.isFinite(difference) ? Math.round(difference) : null;
}

/** The calendar day `days` after `day`; both are `YYYY-MM-DD`. */
export function shiftDay(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** A stored deadline as the `YYYY-MM-DD` value a date field needs; empty when there is none. */
export function dueDateInputValue(dueDate: string | undefined): string {
  return calendarDay(dueDate);
}

export function matchesFocus(todo: Todo, focus: FocusFilter, now: Date | string = new Date()): boolean {
  if (focus === 'completed') return todo.status === 'done';
  if (focus === 'completedToday')
    return (
      todo.status === 'done' &&
      !!todo.completedAt &&
      localDayKey(parseBusinessTimestamp(todo.completedAt)) === (typeof now === 'string' ? now : localDayKey(now))
    );
  if (focus === 'inProgress') return todo.status === 'in-progress';
  if (focus === 'all') return true;
  const days = deadlineDays(todo.dueDate, now);
  if (todo.status === 'done' || days === null) return false;
  if (focus === 'today') return days === 0;
  if (focus === 'overdue') return days < 0;
  return days > 0;
}

export function compareTodos(a: Todo, b: Todo, sort: TodoSort): number {
  if (sort === 'title') return a.title.localeCompare(b.title) || a.id - b.id;
  if (sort === 'priority') {
    const weight = { high: 3, medium: 2, low: 1 };
    return weight[b.priority] - weight[a.priority] || a.id - b.id;
  }
  if (sort === 'status') {
    const weight = { todo: 0, 'in-progress': 1, done: 2 };
    return weight[a.status] - weight[b.status] || a.id - b.id;
  }
  if (sort === 'dueDate') {
    const completed = Number(a.status === 'done') - Number(b.status === 'done');
    if (completed) return completed;
    const time = (todo: Todo) => {
      const value = todo.dueDate ? parseBusinessTimestamp(todo.dueDate).getTime() : NaN;
      return Number.isFinite(value) ? value : Number.MAX_SAFE_INTEGER;
    };
    return time(a) - time(b) || b.createdAt - a.createdAt || a.id - b.id;
  }
  return b.createdAt - a.createdAt || a.id - b.id;
}

export type FocusCounts = Record<Exclude<FocusFilter, 'completed'>, number>;

export function countByFocus(todos: Todo[], today: string): FocusCounts {
  const count = (focus: FocusFilter) => todos.filter(todo => matchesFocus(todo, focus, today)).length;
  return {
    all: todos.length,
    today: count('today'),
    overdue: count('overdue'),
    upcoming: count('upcoming'),
    inProgress: count('inProgress'),
    completedToday: count('completedToday'),
  };
}

export type TodoFilters = {
  search: string;
  focus: FocusFilter;
  priority: Priority | 'all';
  status: Status | 'all';
  tag: string;
  dueDate: string;
  sortBy: TodoSort;
};

export const DEFAULT_FILTERS: TodoFilters = {
  search: '',
  focus: 'all',
  priority: 'all',
  status: 'all',
  tag: 'all',
  dueDate: '',
  sortBy: 'dueDate',
};

/** Whether anything, sort order and search included, differs from the default view. */
export function isViewCustomized(filters: TodoFilters): boolean {
  return (Object.keys(DEFAULT_FILTERS) as Array<keyof TodoFilters>).some(key => filters[key] !== DEFAULT_FILTERS[key]);
}

/** How many of the filters inside the collapsible filter panel are set. */
export function countPanelFilters(filters: TodoFilters): number {
  return (['priority', 'status', 'tag', 'dueDate'] as const).filter(key => filters[key] !== DEFAULT_FILTERS[key])
    .length;
}

export type TodoMatcher = (todo: Todo, focus?: FocusFilter) => boolean;

export function createTodoMatcher(filters: TodoFilters, today: string, locale: string): TodoMatcher {
  const query = filters.search.trim().toLocaleLowerCase(locale);
  return (todo, focus = filters.focus) => {
    if (!matchesFocus(todo, focus, today)) return false;
    if (filters.priority !== 'all' && todo.priority !== filters.priority) return false;
    if (filters.status !== 'all' && todo.status !== filters.status) return false;
    if (filters.tag !== 'all' && !todo.tags.includes(filters.tag)) return false;
    if (filters.dueDate && deadlineDays(todo.dueDate, filters.dueDate) !== 0) return false;
    if (!query) return true;
    return [todo.title, todo.description, todo.assignee, ...todo.tags].some(value =>
      (value ?? '').toLocaleLowerCase(locale).includes(query),
    );
  };
}
