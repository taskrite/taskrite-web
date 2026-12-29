import type { ProductColumn, Task } from '../../types';
import type { SprintItem } from '../../api/taskData';
import { normalizeTaskType } from '../planning/taskPlanning';
import { taskTypeOutline } from './taskTemplates';

export type QuickCreateValidationErrors = Partial<
  Record<'title' | 'productColumnId' | 'assignee' | 'sprintIds' | 'storyPoints' | 'dueDate', string>
>;

export function resolveDefaultTaskColumn(
  columns: ProductColumn[],
  preferredColumnId?: number | null,
): ProductColumn | null {
  if (!columns.length) return null;

  if (preferredColumnId) {
    const preferred = columns.find(column => column.id === preferredColumnId);
    if (preferred) return preferred;
  }

  return (
    columns.find(column => column.isDefault && column.status === 'todo') ??
    columns.find(column => column.status === 'todo') ??
    [...columns].sort((first, second) => first.columnOrder - second.columnOrder)[0] ??
    null
  );
}

export function buildQuickCreateInitialForm(
  columns: ProductColumn[],
  currentSprint?: SprintItem | null,
  preferredColumnId?: number | null,
  locale = 'tr',
): Partial<Task> {
  const defaultColumn = resolveDefaultTaskColumn(columns, preferredColumnId);

  return {
    title: '',
    taskType: 'task',
    description: taskTypeOutline('task', locale),
    productColumnId: defaultColumn?.id,
    priority: 'medium',
    assignee: '',
    dueDate: '',
    tags: '',
    sprintId: currentSprint?.id ?? null,
    sprintIds: currentSprint?.id ? [currentSprint.id] : [],
    storyPoints: null,
  };
}

export function validateQuickCreateTask(
  formData: Partial<Task>,
  columns: ProductColumn[],
  productSprints: SprintItem[],
  messages: {
    titleRequired: string;
    columnRequired: string;
    sprintInvalid: string;
    storyPointsInvalid: string;
    dueDateInvalid: string;
  },
): QuickCreateValidationErrors {
  const errors: QuickCreateValidationErrors = {};

  if (!formData.title?.trim()) errors.title = messages.titleRequired;

  const columnId = Number(formData.productColumnId);
  if (!columnId || !columns.some(column => column.id === columnId)) {
    errors.productColumnId = messages.columnRequired;
  }

  if (Array.isArray(formData.sprintIds) && formData.sprintIds.length > 0) {
    const validSprintIds = new Set(productSprints.map(sprint => sprint.id));
    if (formData.sprintIds.some(sprintId => !validSprintIds.has(sprintId))) {
      errors.sprintIds = messages.sprintInvalid;
    }
  }

  if (formData.storyPoints != null) {
    const points = Number(formData.storyPoints);
    if (!Number.isFinite(points) || points < 0 || points > 100) {
      errors.storyPoints = messages.storyPointsInvalid;
    }
  }

  if (formData.dueDate) {
    const parsed = new Date(`${formData.dueDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) {
      errors.dueDate = messages.dueDateInvalid;
    }
  }

  return errors;
}

export function hasQuickCreateValidationErrors(errors: QuickCreateValidationErrors): boolean {
  return Object.keys(errors).length > 0;
}

export function resetQuickCreateAfterSuccess(
  formData: Partial<Task>,
  currentSprint?: SprintItem | null,
  locale = 'tr',
): Partial<Task> {
  return {
    ...formData,
    title: '',
    // The next task keeps the work type and starts again from its outline.
    description: taskTypeOutline(normalizeTaskType(formData.taskType) ?? 'task', locale),
    acceptanceCriteria: null,
    dueDate: '',
    tags: '',
    // Keep the sprint the person picked (like column and priority); fall back to the active sprint only
    // when the form never had a choice.
    ...(Array.isArray(formData.sprintIds)
      ? { sprintIds: [...formData.sprintIds], sprintId: formData.sprintIds[0] ?? null }
      : { sprintId: currentSprint?.id ?? null, sprintIds: currentSprint?.id ? [currentSprint.id] : [] }),
    storyPoints: null,
  };
}
