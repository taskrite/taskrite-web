import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { normalizeSprint, normalizeTask, type SprintItem, type TaskItem } from './taskData';
import type { TaskType } from '../utils/planning/taskPlanning';
import { readTaskApiJson } from './apiResult';
import { jsonRequest } from './jsonRequest';

const base = `${API_URLS.baseurl}/api/tasks`;

export type TaskPlanningPayload = {
  expectedRevision?: string;
  taskType: TaskType;
  parentTaskId: number | null;
  acceptanceCriteria: string | null;
  originalEstimateMinutes: number | null;
  remainingEstimateMinutes: number | null;
};

export type TaskDependencyItem = {
  id: number;
  title: string;
  taskType: TaskType;
  columnStatus?: string | null;
  columnLabel?: string | null;
  isDone: boolean;
};

/** relatesTo is a symmetric "related to" link; it never blocks either task. */
export type TaskDependencies = {
  blockedBy: TaskDependencyItem[];
  blocks: TaskDependencyItem[];
  relatesTo: TaskDependencyItem[];
};

type RawRecord = Record<string, unknown>;
const pick = (item: RawRecord, camel: string, pascal: string) => item[camel] ?? item[pascal];

const normalizeDependencies = (data: unknown): TaskDependencies => {
  const record = (data ?? {}) as RawRecord;
  const items = (value: unknown): TaskDependencyItem[] =>
    (Array.isArray(value) ? (value as RawRecord[]) : []).map(item => ({
      id: Number(pick(item, 'id', 'Id')),
      title: String(pick(item, 'title', 'Title') ?? ''),
      taskType: (pick(item, 'taskType', 'TaskType') ?? 'task') as TaskType,
      columnStatus: (pick(item, 'columnStatus', 'ColumnStatus') ?? null) as string | null,
      columnLabel: (pick(item, 'columnLabel', 'ColumnLabel') ?? null) as string | null,
      isDone: Boolean(pick(item, 'isDone', 'IsDone')),
    }));
  return {
    blockedBy: items(pick(record, 'blockedBy', 'BlockedBy')),
    blocks: items(pick(record, 'blocks', 'Blocks')),
    relatesTo: items(pick(record, 'relatesTo', 'RelatesTo')),
  };
};

/** Saves the planning fields as one set and returns the refreshed task (with its new revision). */
export async function updateTaskPlanning(taskId: number, payload: TaskPlanningPayload): Promise<TaskItem> {
  const response = await authFetch(`${base}/${taskId}/planning`, jsonRequest('PUT', payload));
  return normalizeTask(await readTaskApiJson<unknown>(response, 'Planlama alanları kaydedilemedi'));
}

export async function getTaskDependencies(taskId: number, signal?: AbortSignal): Promise<TaskDependencies> {
  const response = await authFetch(`${base}/${taskId}/dependencies`, signal ? { signal } : undefined);
  return normalizeDependencies(await readTaskApiJson<unknown>(response, 'Bağımlılıklar yüklenemedi'));
}

export async function addTaskDependency(taskId: number, blockingTaskId: number): Promise<TaskDependencies> {
  const response = await authFetch(`${base}/${taskId}/dependencies`, jsonRequest('POST', { blockingTaskId }));
  return normalizeDependencies(await readTaskApiJson<unknown>(response, 'Bağımlılık eklenemedi'));
}

export async function removeTaskDependency(taskId: number, blockingTaskId: number): Promise<TaskDependencies> {
  const response = await authFetch(`${base}/${taskId}/dependencies/${blockingTaskId}`, jsonRequest('DELETE'));
  return normalizeDependencies(await readTaskApiJson<unknown>(response, 'Bağımlılık kaldırılamadı'));
}

export async function addTaskRelation(taskId: number, relatedTaskId: number): Promise<TaskDependencies> {
  const response = await authFetch(`${base}/${taskId}/relations`, jsonRequest('POST', { relatedTaskId }));
  return normalizeDependencies(await readTaskApiJson<unknown>(response, 'İlişki eklenemedi'));
}

export async function removeTaskRelation(taskId: number, relatedTaskId: number): Promise<TaskDependencies> {
  const response = await authFetch(`${base}/${taskId}/relations/${relatedTaskId}`, jsonRequest('DELETE'));
  return normalizeDependencies(await readTaskApiJson<unknown>(response, 'İlişki kaldırılamadı'));
}

export async function updateColumnWipLimit(columnId: number, wipLimit: number | null): Promise<number | null> {
  const response = await authFetch(`${base}/columns/${columnId}/wip-limit`, jsonRequest('PUT', { wipLimit }));
  const column = await readTaskApiJson<RawRecord | null>(response, 'WIP limiti kaydedilemedi');
  const limit = column ? pick(column, 'wipLimit', 'WipLimit') : null;
  return limit == null ? null : Number(limit);
}

export async function updateSprintNotes(
  sprintId: number,
  notes: { reviewNotes: string | null; retrospectiveNotes: string | null },
): Promise<SprintItem> {
  const response = await authFetch(`${base}/sprints/${sprintId}/notes`, jsonRequest('PUT', notes));
  return normalizeSprint(await readTaskApiJson<unknown>(response, 'Sprint notları kaydedilemedi'));
}
