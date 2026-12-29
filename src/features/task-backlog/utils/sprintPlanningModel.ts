import type { SprintItem, TaskItem } from '@/features/task-management';
import { isBacklogSprint } from './backlogSections';
import { parseSprintDate } from './sprintCalendarModel';

export function getSprintEndDate(startDate: string, duration: number | 'custom', customEnd: string): string {
  if (duration === 'custom') return customEnd;
  const start = parseSprintDate(startDate);
  if (!start) return '';
  start.setDate(start.getDate() + duration * 7 - 1);
  return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}`;
}

export function summarizeSprintTasks(tasks: TaskItem[], isDone: (task: TaskItem) => boolean, today?: Date) {
  const done = tasks.filter(isDone);
  const points = (items: TaskItem[]) => items.reduce((sum, task) => sum + (task.storyPoints ?? 0), 0);
  const totalPoints = points(tasks);
  const completedPoints = points(done);
  return {
    total: tasks.length,
    completed: done.length,
    incomplete: tasks.length - done.length,
    totalPoints,
    completedPoints,
    incompletePoints: totalPoints - completedPoints,
    unestimated: tasks.filter(task => task.storyPoints == null).length,
    overdue: today
      ? tasks.filter(task => {
          const due = parseSprintDate(task.dueDate?.slice(0, 10));
          return due && due < today && !isDone(task);
        }).length
      : 0,
    progress: tasks.length ? Math.round((done.length / tasks.length) * 100) : 0,
  };
}

export function buildSprintCapacity(target: number | null | undefined, planned: number, completeScope: boolean) {
  return {
    target: target ?? null,
    utilization: completeScope && target != null && target > 0 ? Math.round((planned / target) * 100) : null,
  };
}

export type SprintDraftField = 'name' | 'start' | 'end' | 'capacity';

/** Every invalid field of a sprint draft, in form order, so the form can mark all of them at once. */
export function sprintDraftErrors(
  form: { name: string; startDate: string; capacityPoints: string },
  endDate: string,
): SprintDraftField[] {
  const errors: SprintDraftField[] = [];
  if (!form.name.trim() || form.name.trim().length > 200) errors.push('name');
  const hasStart = Boolean(parseSprintDate(form.startDate));
  if (!hasStart) errors.push('start');
  if (hasStart && (!parseSprintDate(endDate) || endDate < form.startDate)) errors.push('end');
  const capacity = Number(form.capacityPoints);
  if (form.capacityPoints.trim() && (!Number.isFinite(capacity) || capacity < 0)) errors.push('capacity');
  return errors;
}

/** The first invalid field, or null when the draft can be saved. */
export function validateSprintDraft(
  form: { name: string; startDate: string; capacityPoints: string },
  endDate: string,
) {
  return sprintDraftErrors(form, endDate)[0] ?? null;
}

export function buildWorkload(tasks: TaskItem[], unassigned = 'Atanmamış') {
  const groups = new Map<string, { key: string; name: string; count: number; points: number }>();
  tasks.forEach(task => {
    const name = task.assignee?.trim() || unassigned;
    const key =
      task.assigneePrincipalId != null
        ? `principal:${task.assigneePrincipalId}`
        : task.assigneeUserId != null
          ? `user:${task.assigneeUserId}`
          : task.assigneeId != null
            ? `assignee:${task.assigneeId}`
            : `name:${name}`;
    const group = groups.get(key) ?? { key, name, count: 0, points: 0 };
    group.count++;
    group.points += task.storyPoints ?? 0;
    groups.set(key, group);
  });
  return [...groups.values()].sort((a, b) => b.points - a.points || b.count - a.count);
}

const isRealSprint = (sprint: SprintItem) => !isBacklogSprint(sprint);
const isoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

/**
 * Starting values for a new sprint: the next number in the "Sprint N" series, the day after the latest sprint ends
 * (or today when that is already past) and the previous sprint's capacity. The user can change all of them.
 */
export function suggestSprintDraft(sprints: SprintItem[], today: Date, prefix = 'Sprint') {
  const real = sprints.filter(isRealSprint);
  const numbers = real
    .map(sprint => sprint.name.match(/(\d+)/)?.[1])
    .filter(Boolean)
    .map(Number);
  const name = `${prefix} ${(numbers.length ? Math.max(...numbers) : real.length) + 1}`;
  const todayIso = isoDate(today);
  const lastEnd = real
    .map(sprint => sprint.endDate?.slice(0, 10) ?? '')
    .filter(value => parseSprintDate(value))
    .sort()
    .pop();
  let startDate = todayIso;
  if (lastEnd) {
    const next = parseSprintDate(lastEnd)!;
    next.setDate(next.getDate() + 1);
    if (isoDate(next) > todayIso) startDate = isoDate(next);
  }
  const latest = [...real]
    .filter(sprint => sprint.capacityPoints != null)
    .sort((a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''))
    .pop();
  return { name, startDate, capacityPoints: latest?.capacityPoints != null ? String(latest.capacityPoints) : '' };
}

/** Sprints (not completed, with dates) whose dates overlap the given range. */
export function findOverlappingSprints(sprints: SprintItem[], startDate: string, endDate: string, ignoreId?: number) {
  if (!parseSprintDate(startDate) || !parseSprintDate(endDate) || endDate < startDate) return [];
  return sprints.filter(
    sprint =>
      isRealSprint(sprint) &&
      sprint.id !== ignoreId &&
      sprint.status !== 'completed' &&
      parseSprintDate(sprint.startDate?.slice(0, 10)) &&
      parseSprintDate(sprint.endDate?.slice(0, 10)) &&
      sprint.startDate!.slice(0, 10) <= endDate &&
      sprint.endDate!.slice(0, 10) >= startDate,
  );
}

const startsAfter = (sprint: SprintItem, endDate: string) => Boolean(sprint.startDate) && sprint.startDate! > endDate;

/**
 * Planned sprints that can follow a sprint that is being completed. `suggested` is the first dated one after it;
 * `candidates` also holds sprints without dates, which the user may still choose.
 */
export function findNextSprints(completing: SprintItem, planned: SprintItem[]) {
  const { endDate } = completing;
  const [suggested = null] = planned
    .filter(sprint => !endDate || startsAfter(sprint, endDate))
    .sort((a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''));
  const candidates = planned.filter(sprint => !endDate || !sprint.startDate || startsAfter(sprint, endDate));
  return { suggested, candidates };
}
