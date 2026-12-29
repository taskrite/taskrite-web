import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { field, int, text } from '@/lib/api/payload';
import { getSessionScopeVersion } from '@/lib/auth/sessionScope';
import { readTaskApiJson } from './apiResult';
import { loadSummaryPages } from './loadSummaryPages';
import { normalizeTask, type PaginatedResult, type TaskItem } from './taskData';

const SUMMARY_PAGE_SIZE = 250;
const MAX_SUMMARY_PAGES = 100_000;

/** Explicit summary projection; legacy list clients retain their full contract. */
export async function fetchTaskSummaryPage(
  productId: number,
  options: {
    currentSprintOnly?: boolean;
    sprintId?: number;
    page?: number;
    pageSize?: number;
    signal?: AbortSignal;
  } = {},
): Promise<PaginatedResult<TaskItem>> {
  const url = new URL(`${API_URLS.tasks}/summary`);
  url.searchParams.set('productId', String(productId));
  const requestedPage = options.page ?? 1;
  const requestedPageSize = options.pageSize ?? SUMMARY_PAGE_SIZE;
  url.searchParams.set('page', String(requestedPage));
  url.searchParams.set('pageSize', String(requestedPageSize));
  if (options.currentSprintOnly) url.searchParams.set('currentSprintOnly', 'true');
  if (options.sprintId !== undefined) url.searchParams.set('sprintId', String(options.sprintId));
  const response = await authFetch(url.toString(), { signal: options.signal });
  const data = await readTaskApiJson<unknown>(response, 'Task summaries could not be loaded');
  if (options.signal?.aborted) throw new DOMException('Task summary cancelled', 'AbortError');
  const rawItems = field(data, 'items');
  if (!Array.isArray(rawItems) || rawItems.some(item => Number(field(item, 'productId', 'ProductId')) !== productId))
    throw new Error('Invalid summary scope');
  const page = field(data, 'page');
  const totalPages = field(data, 'totalPages');
  const totalCount = field(data, 'totalCount');
  if (
    !Number.isSafeInteger(totalPages) ||
    Number(totalPages) < 1 ||
    Number(totalPages) > MAX_SUMMARY_PAGES ||
    page !== requestedPage ||
    !Number.isSafeInteger(totalCount) ||
    Number(totalCount) < 0 ||
    rawItems.length > requestedPageSize
  )
    throw new Error('Invalid summary pagination');
  const items = rawItems.map(item =>
    normalizeTask({
      ...(item as Record<string, unknown>),
      summaryOnly: true,
      description: text(item, ['descriptionPreview', 'DescriptionPreview']),
      commentCount: int(item, 'commentCount', 'CommentCount'),
      attachmentCount: int(item, 'attachmentCount', 'AttachmentCount'),
      subtaskCount: int(item, 'subtaskCount', 'SubtaskCount'),
      completedSubtaskCount: int(item, 'completedSubtaskCount', 'CompletedSubtaskCount'),
    }),
  );
  return {
    items,
    page: Number(page),
    pageSize: Number(field(data, 'pageSize')),
    totalCount: Number(totalCount),
    totalPages: Number(totalPages),
  };
}

export async function fetchTaskSummariesForProduct(
  productId: number,
  options: {
    currentSprintOnly?: boolean;
    signal?: AbortSignal;
    onFirstPage?: (items: TaskItem[], totalCount: number) => void;
  } = {},
): Promise<TaskItem[]> {
  const epoch = getSessionScopeVersion();
  const { onFirstPage, ...request } = options;
  return loadSummaryPages(
    (page, signal) => fetchTaskSummaryPage(productId, { ...request, page, signal }),
    options.signal,
    () => getSessionScopeVersion() === epoch,
    onFirstPage,
  );
}
