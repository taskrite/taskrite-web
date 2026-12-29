import type { TaskItem } from '@/features/task-management';
import { getSortLocale } from '@/lib/format/localeFormatting';

const manualRank = (task: TaskItem) => task.backlogRank ?? task.backlogOrder ?? Number.MAX_SAFE_INTEGER;

/** Manual backlog order; tasks without a rank come last, by title. */
export function sortByBacklogRank(tasks: TaskItem[], locale: string): TaskItem[] {
  return [...tasks].sort(
    (a, b) => manualRank(a) - manualRank(b) || a.title.localeCompare(b.title, getSortLocale(locale)),
  );
}

/** Moves one task to the position of another; null when nothing would change or either task is not in the list. */
export function moveTaskTo(tasks: TaskItem[], taskId: number, targetTaskId: number): TaskItem[] | null {
  const from = tasks.findIndex(task => task.id === taskId);
  const to = tasks.findIndex(task => task.id === targetTaskId);
  if (from < 0 || to < 0 || from === to) return null;
  const moved = [...tasks];
  moved.splice(to, 0, ...moved.splice(from, 1));
  return moved;
}

/** Ranks as the server assigns them: `offset` is the number of tasks on the pages before this list. */
export const withBacklogRanks = (tasks: TaskItem[], offset = 0): TaskItem[] =>
  tasks.map((task, index) => ({ ...task, backlogRank: offset + index + 1 }));
