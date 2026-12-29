import { loadSprintTasks } from '../loadSprintTasks';
import { fetchTaskSummaryPage } from '@/features/task-management';

jest.mock('@/features/task-management', () => ({ fetchTaskSummaryPage: jest.fn() }));
const fetchPage = fetchTaskSummaryPage as jest.MockedFunction<typeof fetchTaskSummaryPage>;
beforeEach(() => fetchPage.mockReset());

it('collects every page before returning a sprint total', async () => {
  fetchPage
    .mockResolvedValueOnce({ items: [{ id: 1 }], page: 1, pageSize: 100, totalPages: 2, totalCount: 2 } as any)
    .mockResolvedValueOnce({ items: [{ id: 2 }], page: 2, pageSize: 100, totalPages: 2, totalCount: 2 } as any);
  const signal = new AbortController().signal;
  expect((await loadSprintTasks(8, 4, signal)).map(task => task.id)).toEqual([1, 2]);
  expect(fetchPage).toHaveBeenLastCalledWith(8, { sprintId: 4, page: 2, pageSize: 100, signal });
});

it('rejects a partial or changing data set instead of presenting misleading totals', async () => {
  fetchPage
    .mockResolvedValueOnce({ items: [{ id: 1 }], page: 1, pageSize: 100, totalPages: 2, totalCount: 2 } as any)
    .mockResolvedValueOnce({ items: [{ id: 2 }], page: 2, pageSize: 100, totalPages: 2, totalCount: 3 } as any);
  await expect(loadSprintTasks(8, 4, new AbortController().signal)).rejects.toThrow('Görevler değişti');
  fetchPage.mockResolvedValueOnce({ items: [{ id: 1 }], page: 1, pageSize: 100, totalPages: 1, totalCount: 2 } as any);
  await expect(loadSprintTasks(8, 4, new AbortController().signal)).rejects.toThrow('tamamı yüklenemedi');
});
