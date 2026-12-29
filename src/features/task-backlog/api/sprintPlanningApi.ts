import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { readTaskApiJson } from '@/features/task-management/api/apiResult';

export type CompleteSprintOptions = {
  sendReportEmail?: boolean;
  unfinishedDisposition: 'keep' | 'backlog' | 'sprint';
  targetSprintId?: number;
  expectedSprintRevision: number;
  idempotencyKey: string;
  expectedTaskRevisions: Array<{ taskId: number; sprintRevision: number; revision?: string }>;
};
export type SprintHistoryItem = {
  sprintId: number;
  name: string;
  startDate?: string;
  endDate?: string;
  completedAtUtc?: string;
  plannedStoryPoints: number | null;
  completedStoryPoints: number | null;
  totalTasks: number | null;
  completedTasks: number | null;
  incompleteTasks: number | null;
  completionPercent: number | null;
  historyAvailable: boolean;
};
export type SprintHistoryPage = {
  items: SprintHistoryItem[];
  page: number;
  totalCount: number;
  totalPages: number;
  averageVelocity: number | null;
};
export type SprintAnalytics = {
  sprintId: number;
  startDate?: string;
  endDate?: string;
  calendarTimeZone: string;
  committedStoryPoints: number | null;
  commitmentCapturedAtUtc?: string;
  historyAvailable: boolean;
  historyComplete: boolean;
  scheduleChanged: boolean;
  missingDays: number;
  commitmentValid: boolean;
  daily: Array<{
    snapshotDate: string;
    observedAtUtc: string;
    remainingStoryPoints: number;
    completedStoryPoints: number;
    addedStoryPoints: number;
    removedStoryPoints: number;
    addedTasks: number;
    removedTasks: number;
  }>;
  closure: SprintHistoryItem | null;
};

export async function updateSprintSchedule(
  sprintId: number,
  startDate: string,
  endDate: string,
  expectedSprintRevision: number,
) {
  const response = await authFetch(`${API_URLS.taskSprint(sprintId)}/schedule`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ startDate, endDate, expectedSprintRevision }),
  });
  return readTaskApiJson<{ id: number; startDate: string; endDate: string; sprintRevision: number }>(
    response,
    'Sprint tarihleri güncellenemedi.',
    'sprint.manage',
  );
}

export async function fetchSprintAnalytics(sprintId: number, signal?: AbortSignal): Promise<SprintAnalytics> {
  return readTaskApiJson(
    await authFetch(`${API_URLS.taskSprint(sprintId)}/analytics`, { signal }),
    'Sprint analizleri yüklenemedi.',
    'sprint.manage',
  );
}

export async function fetchSprintHistory(
  productId: number,
  page: number,
  signal?: AbortSignal,
): Promise<SprintHistoryPage> {
  return readTaskApiJson(
    await authFetch(`${API_URLS.tasks}/products/${productId}/sprint-history?page=${page}&pageSize=50`, { signal }),
    'Sprint geçmişi yüklenemedi.',
    'sprint.manage',
  );
}
