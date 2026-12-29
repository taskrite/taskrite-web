import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { TaskUpdatePayload } from '../utils/realtime/taskManagementStateUtils';
import { ensureTaskApiSuccess, readTaskApiJson } from './apiResult';
import { jsonRequest } from './jsonRequest';
import { normalizeTask, type TaskItem } from './taskData';

export type CreateTaskPayload = {
  productId: number;
  title: string;
  description?: string;
  productColumnId?: number | null;
  priority?: string;
  assignee: string;
  assigneeId?: number | null;
  assigneePrincipalId?: number | null;
  dueDate?: string | null;
  tags?: string[];
  sprintIds?: number[];
  storyPoints?: number | null;
  backlogOrder?: number | null;
  taskType?: string;
  parentTaskId?: number | null;
  acceptanceCriteria?: string | null;
};

export type CreateTaskResponse = {
  id?: number;
  Id?: number;
  message?: string;
  Message?: string;
};

export type UpdateTaskSprintsPayload = {
  expectedRevision?: string;
  sprintIds: number[];
  expectedSprintRevision: number;
};

export type UpdateTaskSprintPayload = {
  expectedRevision?: string;
  sprintId: number | null;
  expectedSprintRevision: number;
};

export type UpdateTaskColumnPayload = {
  expectedRevision?: string;
  productColumnId: number;
};

export type UpdateTaskAssigneePayload = {
  expectedRevision?: string;
  assignee?: string;
  assigneeId?: number | null;
  assigneePrincipalId?: number | null;
};

export type TaskMutationReceipt = { revision: string; task: TaskItem };

async function readMutationReceipt(response: Response, fallback: string): Promise<TaskMutationReceipt | undefined> {
  await ensureTaskApiSuccess(response, fallback);
  if (!response.headers?.get?.('content-type')?.includes('application/json')) return undefined;
  const body = await response.json().catch(() => null);
  const revision = body?.revision ?? body?.Revision;
  const task = body?.task ?? body?.Task;
  return typeof revision === 'string' && /^0x[0-9a-f]{16}$/i.test(revision) && task
    ? { revision, task: normalizeTask(task) }
    : undefined;
}

export async function createTask(payload: CreateTaskPayload): Promise<CreateTaskResponse> {
  const response = await authFetch(API_URLS.tasks, jsonRequest('POST', payload));

  return readTaskApiJson<CreateTaskResponse>(response, 'Task oluşturulamadı', 'task.create');
}

export async function deleteTask(taskId: number, expectedRevision?: string): Promise<void> {
  const response = await authFetch(API_URLS.task(taskId), {
    method: 'DELETE',
    ...(expectedRevision ? { headers: { 'If-Match': `"${expectedRevision}"` } } : {}),
  });

  await ensureTaskApiSuccess(response, 'Task silinemedi', 'task.delete');
}

export async function updateTask(taskId: number, payload: TaskUpdatePayload): Promise<TaskMutationReceipt | undefined> {
  const response = await authFetch(API_URLS.task(taskId), jsonRequest('PUT', payload));

  return readMutationReceipt(response, 'Task güncellenemedi');
}

export async function updateTaskSprints(
  taskId: number,
  payload: UpdateTaskSprintsPayload,
): Promise<TaskMutationReceipt | undefined> {
  const response = await authFetch(API_URLS.taskAssignSprints(taskId), jsonRequest('PUT', payload));

  return readMutationReceipt(response, 'Sprint güncellenemedi');
}

export async function updateTaskSprint(
  taskId: number,
  payload: UpdateTaskSprintPayload,
): Promise<TaskMutationReceipt | undefined> {
  const response = await authFetch(API_URLS.taskAssignSprint(taskId), jsonRequest('PUT', payload));

  return readMutationReceipt(response, 'Sprint güncellenemedi');
}

export async function updateTaskColumn(
  taskId: number,
  payload: UpdateTaskColumnPayload,
): Promise<TaskMutationReceipt | undefined> {
  const response = await authFetch(API_URLS.taskColumn(taskId), jsonRequest('PUT', payload));

  return readMutationReceipt(response, 'Task kolonu güncellenemedi');
}

export async function updateTaskAssignee(
  taskId: number,
  payload: UpdateTaskAssigneePayload,
): Promise<TaskMutationReceipt | undefined> {
  const response = await authFetch(API_URLS.taskAssignee(taskId), jsonRequest('PUT', payload));

  return readMutationReceipt(response, 'Task assignee güncellenemedi');
}
