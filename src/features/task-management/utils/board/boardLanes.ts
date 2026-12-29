import type { Task } from '../../types';
import { isTaskUnassigned, taskAssigneeLabel, unassignedLabel } from '../taskAssignee';

// Jira-style swimlanes: the board is split into horizontal lanes, each showing every column.
export type BoardGroupBy = 'none' | 'assignee' | 'priority';
const BOARD_GROUP_BY: BoardGroupBy[] = ['none', 'assignee', 'priority'];

export type BoardLane = { key: string; label: string; count: number; match: (task: Task) => boolean };

const PRIORITY_ORDER = ['critical', 'high', 'medium', 'low'] as const;

export function parseGroupBy(value: string | null | undefined): BoardGroupBy {
  return BOARD_GROUP_BY.includes(value as BoardGroupBy) ? (value as BoardGroupBy) : 'none';
}

const assigneeKey = (task: Task) => (isTaskUnassigned(task) ? '' : taskAssigneeLabel(task, 'en').trim());

/** Lanes for the visible tasks; lanes without tasks are omitted, "Unassigned" always comes last. */
export function buildBoardLanes(tasks: readonly Task[], groupBy: BoardGroupBy, locale: string): BoardLane[] {
  const tr = locale.startsWith('tr');
  if (groupBy === 'priority') {
    const labels: Record<string, string> = tr
      ? { critical: 'Kritik', high: 'Yüksek', medium: 'Orta', low: 'Düşük' }
      : { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low' };
    return PRIORITY_ORDER.map(priority => ({
      key: `priority:${priority}`,
      label: labels[priority],
      count: tasks.filter(task => task.priority === priority).length,
      match: (task: Task) => task.priority === priority,
    })).filter(lane => lane.count > 0);
  }
  if (groupBy === 'assignee') {
    const counts = new Map<string, number>();
    for (const task of tasks) counts.set(assigneeKey(task), (counts.get(assigneeKey(task)) ?? 0) + 1);
    const collator = new Intl.Collator(tr ? 'tr' : 'en', { sensitivity: 'base' });
    return Array.from(counts.entries())
      .sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : collator.compare(a, b)))
      .map(([name, count]) => ({
        key: `assignee:${name}`,
        label: name || unassignedLabel(locale),
        count,
        match: (task: Task) => assigneeKey(task) === name,
      }));
  }
  return [];
}
