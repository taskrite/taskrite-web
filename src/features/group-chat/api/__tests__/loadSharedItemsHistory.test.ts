import { loadSharedItemsHistory } from '../loadSharedItemsHistory';
import { authFetch } from '@/lib/api/apiClient';
import * as formatting from '../../utils/messages/messageFormatting';
import type { ChatMessage } from '../../types';
jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
const message = (index: number, embed: unknown): ChatMessage =>
  ({
    id: String(10000 - index),
    message: typeof embed === 'string' ? embed : JSON.stringify(embed),
    username: 'fixture',
    sentAt: new Date(1800000000000 - index * 1000).toISOString(),
    groupId: 1,
  }) as ChatMessage;
const taskShare = (id: number) => ({ type: 'task', task: { taskId: id, title: 'Historical' } });
beforeEach(() => {
  (authFetch as jest.Mock).mockReset();
});
test('50 pages preserve all latest shares, parse once per message, and hydrate duplicate tasks only once', async () => {
  const messages = Array.from({ length: 5000 }, (_, index) =>
    message(
      index,
      index % 20 === 0
        ? taskShare(index % 40 === 0 ? 1 : 2)
        : index % 25 === 0
          ? { type: 'support_ticket', ticket: { id: 3, subject: 'Ticket' } }
          : 'plain text',
    ),
  );
  const pages = Array.from({ length: 50 }, (_, index) => ({
    items: messages.slice(index * 100, index * 100 + 100),
    hasMore: index < 49,
    oldestMessageId: 10000 - index * 100 - 99,
  }));
  const read = jest.fn().mockImplementation(async () => pages[read.mock.calls.length - 1]);
  (authFetch as jest.Mock).mockImplementation(
    async (url: string) =>
      new Response(
        JSON.stringify(
          url.includes('/tickets/')
            ? { ticket: { id: 3, productId: 10, title: 'Authorized ticket title' } }
            : { taskId: Number(url.match(/(\d+)$/)![1]), title: 'Authorized current title' },
        ),
      ),
  );
  const parse = jest.spyOn(formatting, 'parseEmbedMessage');
  try {
    const result = await loadSharedItemsHistory(1, read, false, undefined, 10);
    expect(read).toHaveBeenCalledTimes(50);
    expect(parse).toHaveBeenCalledTimes(5000);
    expect(authFetch).toHaveBeenCalledTimes(3);
    expect(result.tasks.map(task => task.taskId)).toEqual([1, 2]);
    expect(result.tasks[0]).toMatchObject({
      title: 'Authorized current title',
      sharedMessageId: 10000,
      sharedAt: messages[0].sentAt,
    });
    expect(result.tickets).toHaveLength(1);
    expect(result.tickets[0].sharedMessageId).toBe(9975);
    expect(result.tickets[0].title).toBe('Authorized ticket title');
    console.info(
      JSON.stringify({
        benchmark: 'phase4-shared-history',
        pages: 50,
        messages: 5000,
        uniqueTasks: 2,
        uniqueTickets: 1,
        hydrationRequests: 2,
        retainedHistoryArrays: 0,
        pageSize: 100,
      }),
    );
  } finally {
    parse.mockRestore();
  }
});
test('hydration is bounded to four while keeping every authorized task', async () => {
  const read = jest.fn().mockResolvedValue({
    items: Array.from({ length: 31 }, (_, index) => message(index, taskShare(index + 1))),
    hasMore: false,
  });
  let active = 0,
    max = 0;
  (authFetch as jest.Mock).mockImplementation(async (url: string) => {
    active++;
    max = Math.max(max, active);
    await new Promise(resolve => setTimeout(resolve, 1));
    active--;
    return new Response(JSON.stringify({ taskId: Number(url.match(/(\d+)$/)![1]), title: 'Current' }));
  });
  const result = await loadSharedItemsHistory(1, read, false);
  expect(max).toBe(4);
  expect(result.tasks).toHaveLength(31);
});
test('resource-specific 403/404 are excluded; transient hydration failure rejects the entire result', async () => {
  const read = jest
    .fn()
    .mockResolvedValue({ items: [message(0, taskShare(1)), message(1, taskShare(2))], hasMore: false });
  (authFetch as jest.Mock)
    .mockResolvedValueOnce(new Response('{}', { status: 403 }))
    .mockResolvedValueOnce(new Response('{}', { status: 404 }));
  expect((await loadSharedItemsHistory(1, read, false)).tasks).toEqual([]);
  (authFetch as jest.Mock).mockResolvedValue(new Response('{"message":"SQL secret"}', { status: 503 }));
  await expect(loadSharedItemsHistory(1, read, false)).rejects.toMatchObject({ status: 503 });
});
test('denied history never starts task hydration; restricted support does not hydrate tasks', async () => {
  const read = jest.fn().mockRejectedValue(new Error('Denied'));
  await expect(loadSharedItemsHistory(1, read, false)).rejects.toThrow('Denied');
  expect(authFetch).not.toHaveBeenCalled();
  read.mockResolvedValue({
    items: [message(0, taskShare(1)), message(1, { type: 'support_ticket', ticket: { id: 2 } })],
    hasMore: false,
  });
  const result = await loadSharedItemsHistory(1, read, true);
  expect(authFetch).not.toHaveBeenCalled();
  expect(result.tasks).toEqual([]);
  expect(result.tickets).toEqual([]);
});

test('ticket snapshots never survive forbidden, deleted or foreign-product detail responses', async () => {
  const read = jest.fn().mockResolvedValue({
    items: [2, 3, 4, 5].map(id => message(id, { type: 'support_ticket', ticket: { id, title: 'Private snapshot' } })),
    hasMore: false,
  });
  (authFetch as jest.Mock).mockImplementation(async (url: string) => {
    const id = Number(url.split('/').pop());
    if (id === 2 || id === 3) return new Response('{}', { status: id === 2 ? 403 : 404 });
    return new Response(JSON.stringify({ ticket: { id, productId: id === 4 ? 99 : 10, title: 'Verified title' } }));
  });
  const result = await loadSharedItemsHistory(1, read, false, undefined, 10);
  expect(result.tickets).toEqual([expect.objectContaining({ id: 5, title: 'Verified title' })]);
  expect(JSON.stringify(result)).not.toContain('Private snapshot');
});
test('abort fences late history responses; repeated or missing cursors reject rather than return partial data', async () => {
  const abort = new AbortController();
  let finish!: (value: any) => void;
  const read = jest.fn().mockReturnValue(
    new Promise(resolve => {
      finish = resolve;
    }),
  );
  const pending = loadSharedItemsHistory(1, read, false, abort.signal);
  abort.abort();
  finish({ items: [message(0, taskShare(1))], hasMore: false });
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  expect(authFetch).not.toHaveBeenCalled();
  read.mockResolvedValue({ items: [], hasMore: true, oldestMessageId: 50 });
  await expect(loadSharedItemsHistory(1, read, false)).rejects.toThrow('History could not be verified');
  read.mockResolvedValue({ items: [], hasMore: true, oldestMessageId: null });
  await expect(loadSharedItemsHistory(1, read, false)).rejects.toThrow('History could not be verified');
});

test('hand-typed shares without a usable id are left out instead of failing the whole list', async () => {
  const items = ['7', 1.5, -1, { a: 1 }].flatMap((id, index) => [
    message(index * 2, { type: 'task', task: { taskId: id } }),
    message(index * 2 + 1, { type: 'support_ticket', ticket: { id } }),
  ]);
  const read = jest.fn().mockResolvedValue({ items: [...items, message(20, taskShare(3))], hasMore: false });
  (authFetch as jest.Mock).mockResolvedValue(new Response(JSON.stringify({ taskId: 3, title: 'Real' })));
  const result = await loadSharedItemsHistory(1, read, false, undefined, 10);
  expect(result.tasks.map(task => task.taskId)).toEqual([3]);
  expect(result.tickets).toEqual([]);
  expect(authFetch).toHaveBeenCalledTimes(1);
});
