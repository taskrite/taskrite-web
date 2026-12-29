import type { CompleteSprintOptions } from '@/features/task-backlog/api/sprintPlanningApi';
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { field } from '@/lib/api/payload';
import { ensureTaskApiSuccess, readTaskApiJson } from './apiResult';
import { jsonRequest } from './jsonRequest';
import {
  normalizeSprint,
  toPaginatedResult,
  type CreateSprintPayload,
  type PaginatedResult,
  type SprintItem,
} from './taskData';
import { requestProductSprints } from './taskReadRequests';

export type CreateSprintResponse = {
  id?: number;
  Id?: number;
  message?: string;
  Message?: string;
};

/** Thrown when a successful sprint response does not carry a recognisable page envelope. */
export class SprintEnvelopeError extends Error {
  constructor() {
    super('Sprint list response is malformed');
    this.name = 'SprintEnvelopeError';
  }
}

/**
 * Reads one sprint page. A real "no sprints" result is a 200 with an empty `items` array; route errors (404),
 * proxy failures and malformed success envelopes are surfaced as errors so the UI can offer a retry instead of
 * presenting them as an empty sprint list.
 */
export async function fetchSprintsForProduct(
  productId: number,
  options?: { page?: number; pageSize?: number; signal?: AbortSignal },
): Promise<PaginatedResult<SprintItem>> {
  const response = await requestProductSprints(productId, options);
  const data = await readTaskApiJson<unknown>(response, 'Sprintler yüklenemedi');
  const sprintItems = Array.isArray(data)
    ? data
    : ([field(data, 'items'), field(data, 'Items'), field(data, 'data')].find(Array.isArray) as unknown[] | undefined);
  if (!sprintItems) throw new SprintEnvelopeError();

  return toPaginatedResult(
    sprintItems.map(normalizeSprint),
    {
      page: field(data, 'page', 'Page', 'currentPage', 'CurrentPage'),
      pageSize: field(data, 'pageSize', 'PageSize'),
      totalCount: field(data, 'totalCount', 'TotalCount'),
      totalPages: field(data, 'totalPages', 'TotalPages'),
    },
    options,
  );
}

const SPRINT_TARGET_PAGE_SIZE = 250;

const SPRINT_TARGET_MAX_PAGES = 40;

/**
 * Every sprint of a product, read page by page (the server caps a page at 250). Used for sprint target
 * pickers so sprints beyond the first page stay selectable on long-lived products.
 */
export async function fetchAllSprintsForProduct(
  productId: number,
  options?: { signal?: AbortSignal },
): Promise<SprintItem[]> {
  const first = await fetchSprintsForProduct(productId, {
    page: 1,
    pageSize: SPRINT_TARGET_PAGE_SIZE,
    signal: options?.signal,
  });
  const items = [...first.items];
  const seen = new Set(items.map(item => item.id));
  const lastPage = Math.min(Math.max(1, first.totalPages), SPRINT_TARGET_MAX_PAGES);
  for (let page = 2; page <= lastPage; page += 1) {
    if (options?.signal?.aborted) throw new DOMException('Sprint read cancelled', 'AbortError');
    const next = await fetchSprintsForProduct(productId, {
      page,
      pageSize: SPRINT_TARGET_PAGE_SIZE,
      signal: options?.signal,
    });
    for (const item of next.items)
      if (!seen.has(item.id)) {
        seen.add(item.id);
        items.push(item);
      }
    if (next.items.length === 0) break;
  }
  return items;
}

export async function createSprint(payload: CreateSprintPayload): Promise<CreateSprintResponse> {
  const response = await authFetch(API_URLS.taskSprints(payload.productId), jsonRequest('POST', payload));

  return readTaskApiJson<CreateSprintResponse>(response, 'Sprint oluşturulamadı', 'sprint.manage');
}

export async function activateSprint(sprintId: number): Promise<void> {
  const response = await authFetch(`${API_URLS.taskSprint(sprintId)}/activate`, {
    method: 'POST',
  });

  await ensureTaskApiSuccess(response, 'Sprint baslatilamadi', 'sprint.manage');
}

export async function completeSprint(
  sprintId: number,
  payload?: { sendReportEmail?: boolean } | CompleteSprintOptions,
): Promise<void> {
  const response = await authFetch(
    API_URLS.taskCompleteSprint(sprintId),
    jsonRequest('POST', payload ?? { sendReportEmail: true }),
  );

  await ensureTaskApiSuccess(response, 'Sprint tamamlanamadı', 'sprint.manage');
}
