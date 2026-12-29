import API_URLS from '@/config/apiConfig';
import { getTaskDetail } from '@/features/task-management/api/taskApi';
import type { TaskItem } from '@/features/task-management/api/taskData';
import { authFetch } from '@/lib/api/apiClient';
import { field, text } from '@/lib/api/payload';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';

export type TaskPreview = { state: 'ready'; task: TaskItem; columnLabel: string | null } | { state: 'unavailable' };

// Each task is asked for once per session, however often its key is hovered.
const previews = new Map<number, Promise<TaskPreview>>();
// Column names per product: the board column is the real workflow state (the task's status field can lag).
const columnLabels = new Map<number, Promise<Map<number, string>>>();
let cacheScope = getSessionScopeVersion();

/** Forgets everything loaded so far; also used between tests. */
export function resetChatTaskPreviewCache() {
  previews.clear();
  columnLabels.clear();
}

/** The caches belong to one signed-in session; a new session (logout, user switch) starts empty. */
function ensureCacheScope() {
  const current = getSessionScopeVersion();
  if (current === cacheScope) return;
  resetChatTaskPreviewCache();
  cacheScope = current;
}

async function fetchColumnLabels(productId: number): Promise<Map<number, string>> {
  const url = new URL(API_URLS.productColumns);
  url.searchParams.set('productId', String(productId));
  const response = await authFetch(url.toString());
  const columns: unknown = response.ok ? await response.json() : [];
  if (!Array.isArray(columns)) return new Map();
  return new Map(
    columns.map(column => [Number(field(column, 'Id', 'id')), text(column, ['ColumnLabel', 'columnLabel'])]),
  );
}

function loadColumnLabels(productId: number): Promise<Map<number, string>> {
  let pending = columnLabels.get(productId);
  if (!pending) {
    pending = fetchColumnLabels(productId).catch(() => new Map<number, string>());
    columnLabels.set(productId, pending);
  }
  return pending;
}

async function fetchPreview(taskId: number): Promise<TaskPreview> {
  try {
    const task = await getTaskDetail(taskId);
    const { productId, productColumnId } = task;
    if (!productId || !productColumnId) return { state: 'ready', task, columnLabel: null };
    const labels = await loadColumnLabels(Number(productId));
    return { state: 'ready', task, columnLabel: labels.get(productColumnId) || null };
  } catch {
    return { state: 'unavailable' };
  }
}

/** Title, state, priority and assignee of a task for its hover card. Never rejects. */
export function loadTaskPreview(taskId: number): Promise<TaskPreview> {
  ensureCacheScope();
  let pending = previews.get(taskId);
  if (!pending) {
    pending = fetchPreview(taskId);
    previews.set(taskId, pending);
  }
  return pending;
}
