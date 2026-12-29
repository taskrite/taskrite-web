import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { int, list } from '@/lib/api/payload';
import { readTaskApiJson } from './apiResult';
import { jsonRequest } from './jsonRequest';

export type TaskOrderScope = 'board' | 'backlog';

export type ReorderTasksPayload = {
  productId: number;
  scope: TaskOrderScope;
  /** The visible list in its new order; ranks become offset + index + 1. */
  taskIds: number[];
  offset?: number;
  movedTaskId?: number | null;
};

export type TaskOrderRank = { taskId: number; rank: number };

export function toTaskOrderRanks(raw: unknown): TaskOrderRank[] {
  return list(raw, 'ranks', 'Ranks')
    .map(item => ({ taskId: int(item, 'taskId', 'TaskId'), rank: int(item, 'rank', 'Rank') }))
    .filter(item => item.taskId > 0 && item.rank > 0);
}

/** Positions for an ordered list, matching the server's rank rule. */
export function buildTaskOrderRanks(taskIds: number[], offset = 0): TaskOrderRank[] {
  return taskIds.map((taskId, index) => ({ taskId, rank: offset + index + 1 }));
}

export async function reorderTasks(payload: ReorderTasksPayload): Promise<TaskOrderRank[]> {
  const response = await authFetch(
    API_URLS.taskOrder,
    jsonRequest('PUT', { offset: 0, movedTaskId: null, ...payload }),
  );
  const body = await readTaskApiJson<unknown>(response, 'Task sıralaması kaydedilemedi', 'task.update');
  const ranks = toTaskOrderRanks(body);
  return ranks.length > 0 ? ranks : buildTaskOrderRanks(payload.taskIds, payload.offset ?? 0);
}
