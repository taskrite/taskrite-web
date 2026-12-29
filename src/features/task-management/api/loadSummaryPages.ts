import type { PaginatedResult, TaskItem } from './taskData';

const TASK_SUMMARY_CONCURRENCY = 4;

/**
 * Complete, ordered board snapshot; at most four page requests and one batch of temporary arrays.
 * `onFirstPage` lets the board render the first page while the remaining pages load (PERF-002); it is only
 * called when more pages follow, and the promise still resolves with the complete snapshot.
 */
export async function loadSummaryPages(
  fetchPage: (page: number, signal: AbortSignal) => Promise<PaginatedResult<TaskItem>>,
  signal?: AbortSignal,
  isCurrent: () => boolean = () => true,
  onFirstPage?: (items: TaskItem[], totalCount: number) => void,
): Promise<TaskItem[]> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  const assertCurrent = () => {
    if (signal?.aborted || controller.signal.aborted || !isCurrent())
      throw new DOMException('Task summary cancelled', 'AbortError');
  };
  signal?.addEventListener('abort', abort, { once: true });
  const records: TaskItem[] = [];
  const ids = new Set<number>();
  try {
    assertCurrent();
    const first = await fetchPage(1, controller.signal);
    assertCurrent();
    if (
      !Number.isSafeInteger(first.pageSize) ||
      first.pageSize < 1 ||
      first.pageSize > 250 ||
      !Number.isSafeInteger(first.totalPages) ||
      first.totalPages < 1 ||
      first.totalPages > 100000 ||
      !Number.isSafeInteger(first.totalCount) ||
      first.totalCount < 0 ||
      first.totalPages !== Math.max(1, Math.ceil(first.totalCount / first.pageSize))
    )
      throw new Error('Invalid summary pagination');
    const append = (result: PaginatedResult<TaskItem>, page: number) => {
      assertCurrent();
      const expectedItems = Math.min(first.pageSize, Math.max(0, first.totalCount - (page - 1) * first.pageSize));
      if (
        result.page !== page ||
        result.pageSize !== first.pageSize ||
        result.totalPages !== first.totalPages ||
        result.totalCount !== first.totalCount ||
        result.items.length !== expectedItems
      )
        throw new Error('Task summary changed; retry loading');
      for (const item of result.items) {
        if (!Number.isSafeInteger(item.id) || item.id <= 0 || ids.has(item.id))
          throw new Error('Incomplete task summary');
        ids.add(item.id);
        records.push(item);
      }
    };
    append(first, 1);
    if (onFirstPage && first.totalPages > 1) {
      assertCurrent();
      onFirstPage(records.slice(), first.totalCount);
    }
    for (let page = 2; page <= first.totalPages; page += TASK_SUMMARY_CONCURRENCY) {
      assertCurrent();
      const batch = await Promise.all(
        Array.from({ length: Math.min(TASK_SUMMARY_CONCURRENCY, first.totalPages - page + 1) }, (_, offset) =>
          fetchPage(page + offset, controller.signal),
        ),
      );
      assertCurrent();
      batch.forEach((result, offset) => append(result, page + offset));
    }
    return records;
  } finally {
    controller.abort();
    signal?.removeEventListener('abort', abort);
  }
}
