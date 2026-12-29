import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { SubTask } from '../types';
import { normalizeSubTaskPayload } from '../utils/realtime/taskManagementStateUtils';
import { ensureTaskApiSuccess, readTaskApiJson } from './apiResult';
import { jsonRequest } from './jsonRequest';

export type CreateTaskSubTaskPayload = {
  title: string;
  assignee?: string;
  assigneeId?: number | null;
};

export type CreateTaskSubTaskResponse = {
  id?: number;
  Id?: number;
  message?: string;
  subTask?: unknown;
  SubTask?: unknown;
  data?: unknown;
  Data?: unknown;
  item?: unknown;
};

export type UpdateTaskSubTaskPayload = {
  title: string;
  isCompleted: boolean;
  assignee?: string;
  assigneeId?: number | null;
};

export async function getTaskSubTasks(taskId: number): Promise<SubTask[]> {
  const response = await authFetch(API_URLS.taskSubTasks(taskId));
  const data = await readTaskApiJson<unknown>(response, 'Alt görevler yüklenemedi');
  return Array.isArray(data) ? data.map(item => normalizeSubTaskPayload(item, taskId)) : [];
}

export async function createTaskSubTask(
  taskId: number,
  payload: CreateTaskSubTaskPayload,
): Promise<CreateTaskSubTaskResponse> {
  const response = await authFetch(API_URLS.taskSubTasks(taskId), jsonRequest('POST', payload));

  return readTaskApiJson<CreateTaskSubTaskResponse>(response, 'Alt görev eklenemedi');
}

export async function updateTaskSubTask(
  taskId: number,
  subTaskId: number,
  payload: UpdateTaskSubTaskPayload,
): Promise<void> {
  const response = await authFetch(API_URLS.taskSubTask(taskId, subTaskId), jsonRequest('PUT', payload));

  await ensureTaskApiSuccess(response, 'Alt görev güncellenemedi');
}

export async function deleteTaskSubTask(taskId: number, subTaskId: number): Promise<void> {
  const response = await authFetch(API_URLS.taskSubTask(taskId, subTaskId), {
    method: 'DELETE',
  });

  await ensureTaskApiSuccess(response, 'Alt görev silinemedi');
}
