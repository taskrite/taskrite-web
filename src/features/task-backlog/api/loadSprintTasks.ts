import { fetchTaskSummaryPage, type TaskItem } from '@/features/task-management';

/** Read every page before presenting a sprint total; never count just the visible page. */
export async function loadSprintTasks(productId: number, sprintId: number, signal: AbortSignal): Promise<TaskItem[]> {
  const tasks = new Map<number, TaskItem>();
  let expectedTotal: number | undefined;
  for (let page = 1; ; page++) {
    const result = await fetchTaskSummaryPage(productId, { sprintId, page, pageSize: 100, signal });
    if (expectedTotal !== undefined && expectedTotal !== result.totalCount)
      throw new Error('Görevler değişti. Güncel verileri tekrar yükleyin.');
    expectedTotal = result.totalCount;
    const previous = tasks.size;
    result.items.forEach(task => tasks.set(task.id, task));
    if (page >= result.totalPages) {
      if (tasks.size !== expectedTotal) throw new Error('Görevlerin tamamı yüklenemedi. Tekrar deneyin.');
      return [...tasks.values()];
    }
    if (tasks.size === previous) throw new Error('Görevlerin tamamı yüklenemedi. Tekrar deneyin.');
  }
}
