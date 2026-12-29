import API_URLS from '@/config/apiConfig';
import { getTaskDetail } from '@/features/task-management';
import { authFetch } from '@/lib/api/apiClient';
import type { Task, TimeEntry, TimeEntryPayload } from '../types';

export async function fetchTimeEntries(params: URLSearchParams): Promise<TimeEntry[]> {
  const response = await authFetch(`${API_URLS.timeEntries}?${params.toString()}`, { cache: 'no-store' });
  if (!response.ok) throw Object.assign(new Error('Failed to fetch time entries'), { status: response.status });
  return response.json();
}

export async function fetchTaskForTimeEntry(taskId: number, _productId: number): Promise<Task | null> {
  try {
    const task = await getTaskDetail(taskId);
    return {
      id: task.id ?? taskId,
      title: task.title ?? '',
      status: task.status ?? '',
      priority: task.priority ?? 'medium',
      storyPoints: task.storyPoints ?? null,
      sprintName: task.sprintName ?? null,
    };
  } catch {
    return null;
  }
}

export async function createTimeEntry(payload: TimeEntryPayload): Promise<void> {
  const response = await authFetch(API_URLS.timeEntries, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error('Failed to create time entry');
}

export async function updateTimeEntry(entryId: number, payload: TimeEntryPayload): Promise<void> {
  const response = await authFetch(API_URLS.timeEntry(entryId), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) throw new Error('Failed to update time entry');
}

export async function deleteTimeEntry(entryId: number): Promise<void> {
  const response = await authFetch(API_URLS.timeEntry(entryId), { method: 'DELETE' });
  if (!response.ok) throw new Error('Failed to delete time entry');
}
