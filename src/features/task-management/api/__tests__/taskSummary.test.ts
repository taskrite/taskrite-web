import { authFetch } from '@/lib/api/apiClient';
import { fetchTaskSummaryPage, fetchTaskSummariesForProduct, fetchTasksForProduct } from '../taskApi';
import { mergeRealtimeTaskUpdate, mergeTasksPreservingLiveFields } from '../../utils/realtime/taskManagementStateUtils';
import { normalizeTask } from '../taskData';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const fetchMock = authFetch as jest.Mock;
const ok = (data: any) => ({
  ok: true,
  status: 200,
  headers: { get: () => 'application/json' },
  json: async () => data,
});
beforeEach(() => fetchMock.mockReset());

test.each([0, 10, 100, 1000])(
  'summary loads %i tasks in bounded pages and retains count/revision/sprint metadata',
  async count => {
    fetchMock.mockImplementation(async (url: string) => {
      const parsed = new URL(url);
      const page = Number(parsed.searchParams.get('page'));
      const size = Number(parsed.searchParams.get('pageSize'));
      expect(size).toBeLessThanOrEqual(250);
      return ok({
        items: Array.from({ length: Math.min(size, Math.max(0, count - (page - 1) * size)) }, (_, i) => ({
          id: (page - 1) * size + i + 1,
          productId: 10,
          title: 'Task',
          descriptionPreview: 'Preview',
          commentCount: 100,
          attachmentCount: 50,
          revision: '0x0000000000000001',
          sprintRevision: 4,
          sprintIds: [2],
        })),
        page,
        pageSize: size,
        totalCount: count,
        totalPages: Math.max(1, Math.ceil(count / size)),
      });
    });
    const items = await fetchTaskSummariesForProduct(10, { currentSprintOnly: true });
    expect(items).toHaveLength(count);
    expect(fetchMock).toHaveBeenCalledTimes(Math.max(1, Math.ceil(count / 250)));
    if (count) {
      expect(items[0]).toMatchObject({
        summaryOnly: true,
        description: 'Preview',
        commentCount: 100,
        attachmentCount: 50,
        comments: [],
        attachments: [],
        sprintRevision: 4,
      });
    }
  },
);

test('foreign product summaries fail closed', async () => {
  fetchMock.mockResolvedValue(
    ok({ items: [{ id: 1, productId: 20 }], page: 1, pageSize: 1, totalCount: 1, totalPages: 1 }),
  );
  await expect(fetchTaskSummaryPage(10)).rejects.toThrow('scope');
});

test('legacy endpoint still transfers its original full detail contract', async () => {
  fetchMock.mockResolvedValue(
    ok([
      {
        id: 1,
        description: 'Full description',
        comments: [{ id: 9, text: 'Full comment' }],
        attachments: [{ id: 5, url: 'private-file' }],
      },
    ]),
  );
  const [task] = await fetchTasksForProduct(10);
  expect(task.description).toBe('Full description');
  expect(task.comments[0].text).toBe('Full comment');
  expect(task.attachments[0].url).toBe('private-file');
  expect(String(fetchMock.mock.calls[0][0])).not.toContain('/summary');
});

test('a summary refresh cannot overwrite hydrated detail or its arrays', () => {
  const current = normalizeTask({
    id: 1,
    description: 'Full private detail',
    comments: [{ id: 9, text: 'Full comment' }],
    attachments: [{ id: 5, url: 'file' }],
    revision: '0x0000000000000001',
  }) as any;
  const incoming = normalizeTask({
    id: 1,
    description: 'Preview',
    summaryOnly: true,
    revision: '0x0000000000000002',
  }) as any;
  const result = mergeRealtimeTaskUpdate(current, incoming);
  expect(result.description).toBe(current.description);
  expect(result.comments).toHaveLength(1);
  expect(result.attachments).toHaveLength(1);
  expect(result.summaryOnly).toBe(false);
});

test('a summary refresh updates counts while preserving an open canonical detail snapshot', () => {
  const current = normalizeTask({
    id: 1,
    description: 'Full description',
    commentCount: 2,
    comments: [{ id: 9, text: 'Comment' }],
    revision: '0x0000000000000001',
  }) as any;
  const summary = normalizeTask({
    id: 1,
    summaryOnly: true,
    description: 'Preview',
    commentCount: 5,
    revision: '0x0000000000000001',
  }) as any;
  const [result] = mergeTasksPreservingLiveFields([summary], [current], current);
  expect(result.commentCount).toBe(5);
  expect(result.description).toBe('Full description');
  expect(result.comments).toHaveLength(1);
});

test('an older REST summary cannot roll back newer realtime revision, fields or counts', () => {
  const current = normalizeTask({
    id: 1,
    title: 'New title',
    description: 'New detail',
    commentCount: 5,
    comments: [{ id: 9, text: 'Deleted' }],
    revision: '0x0000000000000002',
  }) as any;
  const summary = normalizeTask({
    id: 1,
    title: 'Old title',
    summaryOnly: true,
    description: 'Old preview',
    commentCount: 1,
    revision: '0x0000000000000001',
  }) as any;
  const [result] = mergeTasksPreservingLiveFields([summary], [current], undefined, new Set([9]));
  expect(result).toMatchObject({
    title: 'New title',
    description: 'New detail',
    commentCount: 5,
    revision: '0x0000000000000002',
  });
  expect(result.comments).toEqual([]);
});
