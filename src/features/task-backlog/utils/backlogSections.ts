import type { SprintItem } from '@/features/task-management';
import { translate, type Locale } from '@/i18n';
import type { SprintSection } from '../types';

export const BACKLOG_SECTION_ID = 'backlog';

export const sprintSectionId = (sprintId: number) => `sprint-${sprintId}`;

/** The API stores the backlog as a sprint row; older products only identify it by name. */
export const isBacklogSprint = (sprint: Pick<SprintItem, 'isBacklog' | 'name'>) =>
  Boolean(sprint.isBacklog) || sprint.name.trim().toLowerCase() === 'backlog';

export const isBacklogSection = (section: Pick<SprintSection, 'id'> | null | undefined) =>
  section?.id === BACKLOG_SECTION_ID;

const STATUS_RANK: Record<string, number> = { active: 0, planned: 1, completed: 2 };
const OTHER_STATUS_RANK = 3;
const statusRank = (status: string) => STATUS_RANK[status] ?? OTHER_STATUS_RANK;

/** The backlog first, then sprints by lifecycle (active, planned, completed, other) and newest first. */
export function buildBacklogSections(sprints: SprintItem[], locale: Locale): SprintSection[] {
  const backlogSprint = sprints.find(isBacklogSprint) ?? null;
  const orderedSprints = sprints
    .filter(sprint => sprint.id !== backlogSprint?.id)
    .sort((a, b) => statusRank(a.status) - statusRank(b.status) || b.id - a.id);

  return [
    {
      id: BACKLOG_SECTION_ID,
      sprintId: backlogSprint?.id ?? 0,
      title: 'Backlog',
      subtitle: translate(locale, 'ui.taskBacklogList.tasksNotAssignedSprint'),
      status: translate(locale, 'ui.taskBacklogList.unscheduled'),
      sprint: backlogSprint ?? undefined,
    },
    ...orderedSprints.map(sprint => ({
      id: sprintSectionId(sprint.id),
      sprintId: sprint.id,
      title: sprint.name,
      subtitle: sprint.goal || translate(locale, 'ui.taskBacklogList.noSprintGoalAdded'),
      status: sprint.status,
      sprint,
    })),
  ];
}

/** Sections shown on the planning board: running work first, then planned sprints, the backlog last. */
export function selectPlanningSections(sections: SprintSection[]): SprintSection[] {
  return [
    ...sections.filter(section => section.status === 'active'),
    ...sections.filter(section => section.status === 'planned'),
    ...sections.filter(isBacklogSection),
  ];
}

const STATUS_LABEL_KEYS: Record<string, string> = {
  active: 'auto.taskBacklog_sprintActive',
  planned: 'auto.taskBacklog_sprintPlanned',
  completed: 'auto.taskBacklog_sprintCompleted',
  cancelled: 'auto.taskBacklog_sprintCancelled',
};

/** Unknown statuses (such as the backlog's own label) are shown as they are. */
export function sprintStatusLabel(status: string, locale: Locale): string {
  const key = STATUS_LABEL_KEYS[status];
  return key ? translate(locale, key) : status;
}

const PHASE_LABEL_KEYS: Record<string, string> = {
  active: 'ui.taskBacklogList.currentSprint',
  planned: 'ui.taskBacklogList.plannedSprint',
  completed: 'ui.taskBacklogList.pastSprint',
};

export function sectionPhaseLabel(section: SprintSection, locale: Locale): string {
  if (isBacklogSection(section)) return translate(locale, 'ui.taskBacklogList.outsideSprint');
  return translate(locale, PHASE_LABEL_KEYS[section.status] ?? 'ui.taskBacklogList.closedSprint');
}
