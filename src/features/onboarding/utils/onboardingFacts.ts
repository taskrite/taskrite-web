import type { TaskItem } from '@/features/task-management/api/taskData';

export type OnboardingFacts = [
  hasTask: boolean,
  hasColleague: boolean,
  hasAssignedTask: boolean,
  hasCompletedAssignedTask: boolean,
];

/** Which of the first steps the product already shows. "Assigned" means to a colleague, not to the user. */
export function onboardingFacts(
  tasks: TaskItem[],
  memberIds: number[],
  userId: number,
  completedColumnIds: number[],
): OnboardingFacts {
  const assignedToColleague = tasks.filter(task => {
    const assigneeId = Number(task.assigneeUserId ?? task.assigneeId);
    return memberIds.includes(assigneeId) && assigneeId !== userId && (task.assigneeType ?? 'USER') === 'USER';
  });
  return [
    tasks.length > 0,
    memberIds.some(id => id !== userId),
    assignedToColleague.length > 0,
    assignedToColleague.some(task => completedColumnIds.includes(task.productColumnId ?? 0)),
  ];
}
