import type { TaskItem } from '../../api/taskData';
import type { ProductColumn } from '../../types';

/** Only what progress needs from a column, so both the board and the backlog column shapes fit. */
type ColumnStatus = Pick<ProductColumn, 'id' | 'status'>;

export type EpicProgress = {
  total: number;
  done: number;
  points: number;
  donePoints: number;
  unestimated: number;
  percent: number;
};

/** A task counts as done when its board column is a done column (the same rule the board uses). */
export function isTaskDone(task: Pick<TaskItem, 'productColumnId' | 'status'>, columns: ColumnStatus[]) {
  const column = columns.find(item => item.id === task.productColumnId);
  return column ? column.status === 'done' : task.status === 'production';
}

/**
 * Progress of an epic from its child tasks. The percentage follows story points when every child is estimated,
 * otherwise the number of tasks, so unestimated work is not hidden behind a misleading 100%.
 */
export function summarizeEpic(children: TaskItem[], columns: ColumnStatus[]): EpicProgress {
  let done = 0,
    points = 0,
    donePoints = 0,
    unestimated = 0;
  for (const child of children) {
    const finished = isTaskDone(child, columns);
    if (finished) done++;
    if (child.storyPoints == null) unestimated++;
    else {
      points += child.storyPoints;
      if (finished) donePoints += child.storyPoints;
    }
  }
  const total = children.length;
  const byPoints = total > 0 && unestimated === 0 && points > 0;
  const percent = total === 0 ? 0 : Math.round((byPoints ? donePoints / points : done / total) * 100);
  return { total, done, points, donePoints, unestimated, percent };
}

export type EpicOverviewItem = { epic: TaskItem; children: TaskItem[]; progress: EpicProgress; done: boolean };

/** Every epic of the product with its children and progress; open epics first, then by title. */
export function buildEpicOverview(tasks: TaskItem[], columns: ColumnStatus[]): EpicOverviewItem[] {
  const byParent = new Map<number, TaskItem[]>();
  for (const task of tasks) {
    if (task.parentTaskId == null || task.taskType === 'epic') continue;
    const list = byParent.get(task.parentTaskId) ?? [];
    list.push(task);
    byParent.set(task.parentTaskId, list);
  }
  return tasks
    .filter(task => task.taskType === 'epic')
    .map(epic => {
      const children = byParent.get(epic.id) ?? [];
      return { epic, children, progress: summarizeEpic(children, columns), done: isTaskDone(epic, columns) };
    })
    .sort((a, b) => Number(a.done) - Number(b.done) || a.epic.title.localeCompare(b.epic.title));
}

/** Epics referenced by the given tasks, for a filter: id and title, sorted by title. */
export function epicOptionsFromTasks(tasks: Array<{ parentTaskId?: number | null; parentTaskTitle?: string | null }>) {
  const options = new Map<number, string>();
  for (const task of tasks)
    if (task.parentTaskId != null)
      options.set(task.parentTaskId, task.parentTaskTitle?.trim() || `#${task.parentTaskId}`);
  return [...options].map(([id, title]) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title));
}
