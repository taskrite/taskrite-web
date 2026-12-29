import { formatDateSafe, type SprintItem, type TaskItem } from '@/features/task-management';
import { translate, type Locale } from '@/i18n';
import { createSprintText } from './backlogText';

const isUnassigned = (task: TaskItem) => !task.assigneeId && !task.assigneePrincipalId && !task.assigneeUserId;

/** What is not ready yet about a sprint someone is about to start. Warnings never block the start. */
export function sprintStartWarnings(sprint: SprintItem, tasks: TaskItem[], locale: Locale): string[] {
  const t = createSprintText(locale);
  const unassigned = tasks.filter(isUnassigned).length;
  const unestimated = tasks.filter(task => task.storyPoints == null).length;
  const points = tasks.reduce((sum, task) => sum + (Number(task.storyPoints) || 0), 0);
  const capacity = sprint.capacityPoints;

  const warnings: string[] = [];
  if (tasks.length === 0) warnings.push(t('startEmpty'));
  if (unassigned > 0) warnings.push(t('startUnassigned', { count: unassigned }));
  if (unestimated > 0) warnings.push(t('startUnestimated', { count: unestimated }));
  if (capacity != null && capacity > 0 && points > capacity)
    warnings.push(t('startOverCapacity', { points, capacity }));
  return warnings.map(warning => `⚠ ${warning}`);
}

/** The confirmation text for starting a sprint: its goal and dates, the sprint already running, then the warnings. */
export function describeSprintStart(
  sprint: SprintItem,
  activeSprint: SprintItem | null,
  warnings: string[],
  locale: Locale,
): string {
  const lines = [translate(locale, 'auto.taskBacklogPlanner_startSprintConfirm', { name: sprint.name })];
  if (sprint.goal) lines.push(translate(locale, 'auto.taskBacklogPlanner_confirmGoal', { goal: sprint.goal }));
  if (sprint.startDate || sprint.endDate)
    lines.push(
      translate(locale, 'auto.taskBacklogPlanner_confirmDates', {
        start: sprint.startDate ? formatDateSafe(sprint.startDate) : '-',
        end: sprint.endDate ? formatDateSafe(sprint.endDate) : '-',
      }),
    );
  if (activeSprint)
    lines.push(translate(locale, 'auto.taskBacklogPlanner_confirmActiveSprint', { name: activeSprint.name }));
  return [...lines, ...warnings].join('\n');
}
