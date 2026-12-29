import type { ProductColumn, Task } from '../types';

export function indexTaskColumns(columns: ProductColumn[]) {
  const index = new Map<number, ProductColumn>();
  for (const column of columns) if (!Number.isNaN(column.id) && !index.has(column.id)) index.set(column.id, column);
  return index;
}

export type TaskListSortKey = 'title' | 'status' | 'priority' | 'assignee' | 'dueDate' | 'storyPoints';
export function sortWorkspaceTasks(
  tasks: Task[],
  columnsById: ReadonlyMap<number, ProductColumn>,
  key: TaskListSortKey,
  direction: 'asc' | 'desc',
) {
  const rank = { critical: 4, high: 3, medium: 2, low: 1 };
  const value = (task: Task): string | number => {
    switch (key) {
      case 'title':
        return task.title.toLowerCase();
      case 'status':
        return columnsById.get(task.productColumnId!)?.status ?? task.status;
      case 'priority':
        return rank[task.priority];
      case 'assignee':
        return (task.assignee || '').toLowerCase();
      case 'dueDate':
        return task.dueDate || '9999-12-31';
      case 'storyPoints':
        return task.storyPoints ?? 0;
    }
  };
  // Project the active key once; native stable sort retains equal-key input ordering.
  return tasks
    .map(task => ({ task, value: value(task) }))
    .sort((first, second) => {
      const result = first.value > second.value ? 1 : first.value < second.value ? -1 : 0;
      return direction === 'asc' ? result : -result;
    })
    .map(entry => entry.task);
}

const DAY = 86_400_000;

/** Local midnight of a "YYYY-MM-DD…" value; null when it is missing or not a date. */
export function localDay(value?: string | null): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  if (!match) return null;
  const time = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).getTime();
  return Number.isNaN(time) ? null : time;
}

/**
 * Day-scale delivery timeline: dated tasks sorted by due day, and a day range that covers the tasks, the sprint
 * and a little either side of today. Positions are day indexes from the first day.
 */
export function buildDeadlineTimeline(
  tasks: Task[],
  todayTime: number,
  sprint?: { startDate?: string | null; endDate?: string | null } | null,
) {
  const dated = tasks
    .map(task => ({ task, dueTime: localDay(task.dueDate) }))
    .filter((entry): entry is { task: Task; dueTime: number } => entry.dueTime != null)
    .sort((first, second) => first.dueTime - second.dueTime);
  const sprintStart = localDay(sprint?.startDate);
  const sprintEnd = localDay(sprint?.endDate);
  let min = todayTime - 3 * DAY,
    max = todayTime + 7 * DAY;
  for (const time of [dated[0]?.dueTime, dated[dated.length - 1]?.dueTime, sprintStart, sprintEnd]) {
    if (time == null) continue;
    min = Math.min(min, time - DAY);
    max = Math.max(max, time + DAY);
  }
  const index = (time: number) => Math.round((time - min) / DAY);
  const dayCount = index(max) + 1;
  const days = Array.from(
    { length: dayCount },
    (_, offset) => new Date(new Date(min).setDate(new Date(min).getDate() + offset)),
  );
  return {
    datedTasks: dated,
    startTime: min,
    dayCount,
    days,
    index,
    todayIndex: index(todayTime),
    sprintStartIndex: sprintStart != null ? index(sprintStart) : null,
    sprintEndIndex: sprintEnd != null ? index(sprintEnd) : null,
  };
}

export type DeliveryState = 'done' | 'overdue' | 'soon' | 'planned';
/** Marker state: done work, overdue, due within two days, or planned later. */
export function deliveryState(dueTime: number, todayTime: number, done: boolean): DeliveryState {
  if (done) return 'done';
  if (dueTime < todayTime) return 'overdue';
  return dueTime - todayTime <= 2 * DAY ? 'soon' : 'planned';
}
