import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { field } from '@/lib/api/payload';
import { readTaskApiJson } from './apiResult';
import {
  isFullBacklogTask,
  normalizeFullTaskList,
  normalizeSprintTaskPage,
  normalizeTask,
  type PaginatedResult,
  type TaskItem,
} from './taskData';
import { requestProductTasks, requestSprintTasks } from './taskReadRequests';

export async function fetchTasksForProduct(productId: number, options?: { currentSprintOnly?: boolean }) {
  const response = await requestProductTasks(productId, options);
  const data = await readTaskApiJson<unknown>(response, 'Tasks yüklenemedi');
  return normalizeFullTaskList(data);
}

export async function fetchBacklogTasksForProduct(productId: number) {
  const items = await fetchTasksForProduct(productId);
  return items.filter(isFullBacklogTask);
}

export async function fetchTasksBySprint(
  productId: number,
  sprintId: number,
  options?: { page?: number; pageSize?: number },
): Promise<PaginatedResult<TaskItem>> {
  const response = await requestSprintTasks(productId, sprintId, options);
  const data = await readTaskApiJson<unknown>(response, 'Sprint taskları yüklenemedi');
  return normalizeSprintTaskPage(data, options);
}

function getTaskPayload(data: unknown) {
  return field(data, 'task', 'data', 'item', 'Task') ?? data;
}

export async function getTaskDetail(taskId: number, options?: { signal?: AbortSignal }): Promise<TaskItem> {
  const response = options?.signal
    ? await authFetch(API_URLS.task(taskId), { signal: options.signal })
    : await authFetch(API_URLS.task(taskId));
  const data = await readTaskApiJson<unknown>(response, 'Task detayı yüklenemedi');
  return normalizeTask(getTaskPayload(data));
}
