import { authFetch } from '@/lib/api/apiClient';
import { fetchTaskSummariesForProduct } from '../taskApi';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

test('synthetic 10000-task loading preserves the complete ordered board contract', async () => {
  const { performance } = jest.requireActual('perf_hooks');
  let active = 0,
    maxActive = 0;
  (authFetch as jest.Mock).mockImplementation(async (url: string) => {
    const page = Number(new URL(url).searchParams.get('page'));
    active++;
    maxActive = Math.max(maxActive, active);
    await new Promise(resolve => setTimeout(resolve, 5));
    active--;
    return {
      ok: true,
      status: 200,
      headers: { get: () => 'application/json' },
      json: async () => ({
        page,
        pageSize: 250,
        totalPages: 40,
        totalCount: 10000,
        items: Array.from({ length: 250 }, (_, i) => ({
          id: (page - 1) * 250 + i + 1,
          productId: 10,
          title: 'Synthetic task',
          descriptionPreview: 'Summary',
          revision: '0x0000000000000001',
          sprintIds: [2],
        })),
      }),
    };
  });
  const start = performance.now();
  const tasks = await fetchTaskSummariesForProduct(10, { currentSprintOnly: true });
  const elapsedMs = Math.round((performance.now() - start) * 100) / 100;
  expect(tasks).toHaveLength(10000);
  expect(tasks.map(task => task.id)).toEqual(Array.from({ length: 10000 }, (_, i) => i + 1));
  expect(authFetch).toHaveBeenCalledTimes(40);
  console.info(
    JSON.stringify({
      benchmark: 'synthetic-10000-summary',
      latencyPerRequestMs: 5,
      elapsedMs,
      requests: 40,
      maxActive,
      tasks: tasks.length,
    }),
  );
});
