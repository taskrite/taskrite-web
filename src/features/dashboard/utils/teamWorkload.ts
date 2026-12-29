import type { DashboardData } from '../types';

type TeamMember = DashboardData['teamPerformanceData'][number];

export type WorkloadEntry = TeamMember & { open: number };

function isMeasured(member: TeamMember) {
  return (
    Number.isFinite(member.tasks) &&
    Number.isFinite(member.completed) &&
    member.completed >= 0 &&
    member.tasks >= member.completed
  );
}

/** Open work per member, busiest first. Null when the numbers are missing or contradict each other. */
export function summarizeWorkload(members: TeamMember[] | undefined, unassignedLabel: string) {
  if (!members?.every(isMeasured)) return null;
  const entries: WorkloadEntry[] = members
    .filter(member => member.tasks > 0)
    .map(member => ({
      ...member,
      open: member.tasks - member.completed,
      name: member.name.trim() || unassignedLabel,
    }))
    .sort((left, right) => right.open - left.open || right.tasks - left.tasks);
  const sumOf = (key: 'open' | 'tasks' | 'completed') => entries.reduce((sum, entry) => sum + entry[key], 0);
  return { entries, totals: { open: sumOf('open'), tasks: sumOf('tasks'), completed: sumOf('completed') } };
}
