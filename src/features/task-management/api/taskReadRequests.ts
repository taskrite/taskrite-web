import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';

type PageOptions = { page?: number; pageSize?: number };

export function requestProductSprints(
  productId: number,
  options?: PageOptions & { signal?: AbortSignal },
): Promise<Response> {
  const url = new URL(API_URLS.taskSprints(productId));
  if (options?.page) url.searchParams.append('page', options.page.toString());
  if (options?.pageSize) url.searchParams.append('pageSize', options.pageSize.toString());
  return options?.signal ? authFetch(url.toString(), { signal: options.signal }) : authFetch(url.toString());
}

export function requestSprintTasks(productId: number, sprintId: number, options?: PageOptions): Promise<Response> {
  return authFetch(API_URLS.taskBySprint(productId, sprintId, options?.page ?? 1, options?.pageSize ?? 20));
}

export function requestProductTasks(productId: number, options?: { currentSprintOnly?: boolean }): Promise<Response> {
  const url = new URL(API_URLS.tasks);
  url.searchParams.append('productId', productId.toString());
  if (options?.currentSprintOnly) url.searchParams.append('currentSprintOnly', 'true');
  return authFetch(url.toString());
}
