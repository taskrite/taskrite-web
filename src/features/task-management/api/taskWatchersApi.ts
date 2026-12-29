import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { readTaskApiJson } from './apiResult';

export type TaskWatcher = { userId: number; name: string };
/** available is false until the server supports watching; the watch button is then hidden. */
export type TaskWatchers = { available: boolean; isWatching: boolean; watchers: TaskWatcher[] };

type RawRecord = Record<string, unknown>;
const pick = (item: RawRecord, camel: string, pascal: string) => item[camel] ?? item[pascal];

export const normalizeWatchers = (data: unknown): TaskWatchers => {
  const record = (data ?? {}) as RawRecord;
  const list = pick(record, 'watchers', 'Watchers');
  return {
    available: Boolean(pick(record, 'available', 'Available')),
    isWatching: Boolean(pick(record, 'isWatching', 'IsWatching')),
    watchers: (Array.isArray(list) ? (list as RawRecord[]) : []).map(item => ({
      userId: Number(pick(item, 'userId', 'UserId')),
      name: String(pick(item, 'name', 'Name') ?? ''),
    })),
  };
};

const url = (taskId: number, suffix = '') => `${API_URLS.baseurl}/api/tasks/${taskId}/watchers${suffix}`;

export async function getTaskWatchers(taskId: number, signal?: AbortSignal): Promise<TaskWatchers> {
  const response = await authFetch(url(taskId), signal ? { signal } : undefined);
  return normalizeWatchers(await readTaskApiJson<unknown>(response, 'Takipçiler yüklenemedi'));
}

export async function setTaskWatching(taskId: number, watching: boolean): Promise<TaskWatchers> {
  const response = await authFetch(url(taskId, '/me'), { method: watching ? 'PUT' : 'DELETE' });
  return normalizeWatchers(await readTaskApiJson<unknown>(response, 'Takip durumu değiştirilemedi'));
}
