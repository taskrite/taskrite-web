import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type { ProjectUserOption } from '../types';
import { normalizeAssignableEntities, normalizeProjectUserOptions } from '../utils/realtime/taskManagementStateUtils';
import { ensureTaskApiSuccess, readTaskApiJson } from './apiResult';

export type TaskAssignableAssigneesResult = {
  users: ProjectUserOption[];
};

export async function getTaskAssignableAssignees(
  productId: number,
  signal?: AbortSignal,
): Promise<TaskAssignableAssigneesResult> {
  const url = API_URLS.taskAssignableAssignees(productId);
  const response = await (signal ? authFetch(url, { signal }) : authFetch(url));
  const data = await readTaskApiJson<unknown>(response, 'Atanabilir kullanıcılar yüklenemedi');
  return normalizeAssignableEntities(data);
}

/**
 * People a task can be assigned to. Falls back to the product's member list when the
 * assignable-assignees endpoint is unavailable, so assignee pickers still work.
 */
export async function fetchTaskAssignees(
  productId: number,
  signal?: AbortSignal,
): Promise<TaskAssignableAssigneesResult> {
  try {
    return await getTaskAssignableAssignees(productId, signal);
  } catch (error) {
    if (signal?.aborted) throw error;
    const response = await authFetch(API_URLS.productUsers(productId), { signal });
    await ensureTaskApiSuccess(response, 'Project users could not be loaded', 'task.read');
    return { users: normalizeProjectUserOptions(await response.json()) };
  }
}
