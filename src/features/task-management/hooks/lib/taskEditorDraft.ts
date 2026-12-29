import type { CreateTaskPayload } from '../../api/taskApi';
import type { Task } from '../../types';
import { cleanAcceptanceCriteria, cleanTemplateDescription } from '../../utils/editor/taskTemplates';
import { normalizeTagsForApi, type TaskUpdatePayload } from '../../utils/realtime/taskManagementStateUtils';

type TaskDraft = Partial<Task>;

/** Fields whose change counts as unsaved work when the editor is closed. */
const DRAFT_KEYS = [
  'title',
  'description',
  'dueDate',
  'productColumnId',
  'priority',
  'assigneePrincipalId',
  'assignee',
  'assigneeId',
  'assigneeType',
  'storyPoints',
  'sprintId',
  'sprintIds',
] as const satisfies ReadonlyArray<keyof Task>;

export const hasUnsavedTaskDraft = (draft: TaskDraft, initial: TaskDraft) =>
  DRAFT_KEYS.some(key => JSON.stringify(draft[key] ?? '') !== JSON.stringify(initial[key] ?? ''));

const isSameSprintSet = (first: number[], second: number[]) =>
  JSON.stringify([...first].sort()) === JSON.stringify([...second].sort());

/** Sprints a saved draft belongs to; without an explicit choice that is `defaultSprintId`, or the backlog. */
export const draftSprintIds = (draft: TaskDraft, defaultSprintId: number | null | undefined): number[] => {
  if (Array.isArray(draft.sprintIds)) return draft.sprintIds;
  return defaultSprintId ? [defaultSprintId] : [];
};

const sharedDraftFields = (draft: TaskDraft, productId: number) => ({
  productId,
  title: draft.title || '',
  productColumnId: draft.productColumnId,
  priority: draft.priority || 'medium',
  assignee: draft.assignee || '',
  assigneePrincipalId: draft.assigneePrincipalId,
  dueDate: draft.dueDate || null,
  tags: normalizeTagsForApi(draft.tags).map(String),
  storyPoints: draft.storyPoints ?? null,
});

export function buildTaskEditPayload(
  draft: TaskDraft,
  editingTask: Task,
  productId: number,
  sprintIds: number[],
): TaskUpdatePayload {
  return {
    ...sharedDraftFields(draft, productId),
    description: draft.description || '',
    assigneeId: draft.assigneeId ?? null,
    // Unchanged sprints are left out so the save does not compete with a sprint change made elsewhere.
    sprintIds: isSameSprintSet(sprintIds, editingTask.sprintIds ?? []) ? undefined : sprintIds,
    expectedSprintRevision: draft.sprintRevision,
    expectedRevision: draft.revision,
    backlogOrder: editingTask.backlogOrder ?? null,
    branchName: editingTask.branchName ?? null,
  };
}

export function buildTaskCreatePayload(draft: TaskDraft, productId: number, sprintIds: number[]): CreateTaskPayload {
  return {
    ...sharedDraftFields(draft, productId),
    description: cleanTemplateDescription(draft.description),
    assigneeId: draft.assigneeId,
    sprintIds,
    taskType: draft.taskType ?? 'task',
    acceptanceCriteria: cleanAcceptanceCriteria(draft.acceptanceCriteria),
  };
}
