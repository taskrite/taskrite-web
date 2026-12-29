import { authFetch } from '@/lib/api/apiClient';
import * as legacy from '../taskData';
import { TaskApiError } from '../apiResult';
import * as api from '../taskApi';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));

const fetchMock = jest.mocked(authFetch);

function reply(body: unknown, status = 200) {
  fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
}

const task = (id: number, fields = {}) => ({ id, productId: 12, title: `Task ${id}`, ...fields });

test('sprint reads share the GET request while retaining their pagination casing contracts', async () => {
  const response = { Items: [{ Id: 4, Name: 'Sprint', StartDate: '2026-11-01T10:30:00' }], Page: 3, TotalCount: 15 };
  const options = { page: 2, pageSize: 5 };
  reply(response);
  await expect(legacy.fetchSprintsForProduct(12, options)).resolves.toEqual({
    items: [],
    page: 2,
    pageSize: 5,
    totalCount: 0,
    totalPages: 1,
  });
  reply(response);
  await expect(api.fetchSprintsForProduct(12, options)).resolves.toMatchObject({
    items: [{ id: 4, startDate: '2026-11-01' }],
    page: 3,
    pageSize: 5,
    totalCount: 15,
    totalPages: 3,
  });
  expect(fetchMock.mock.calls).toEqual([
    [expect.stringContaining('/api/tasks/sprints?productId=12&page=2&pageSize=5')],
    [expect.stringContaining('/api/tasks/sprints?productId=12&page=2&pageSize=5')],
  ]);
});

test('the legacy sprint reader keeps mapping HTTP 404 and the historical message fallback to an empty page', async () => {
  const options = { page: 2, pageSize: 5 };
  const empty = { items: [], page: 2, pageSize: 5, totalCount: 0, totalPages: 1 };
  reply({}, 404);
  await expect(legacy.fetchSprintsForProduct(12, options)).resolves.toEqual(empty);
  fetchMock.mockRejectedValueOnce(new Error('fixture includes 404'));
  await expect(legacy.fetchSprintsForProduct(12, options)).resolves.toEqual(empty);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

test('the public sprint reader separates a real empty page from route errors and malformed envelopes', async () => {
  const options = { page: 1, pageSize: 5 };
  reply({ items: [], page: 1, pageSize: 5, totalCount: 0, totalPages: 1 });
  await expect(api.fetchSprintsForProduct(12, options)).resolves.toEqual({
    items: [],
    page: 1,
    pageSize: 5,
    totalCount: 0,
    totalPages: 1,
  });
  reply({}, 404);
  await expect(api.fetchSprintsForProduct(12, options)).rejects.toHaveProperty('status', 404);
  reply({ unexpected: true });
  await expect(api.fetchSprintsForProduct(12, options)).rejects.toBeInstanceOf(api.SprintEnvelopeError);
  fetchMock.mockRejectedValueOnce(new Error('network 404'));
  await expect(api.fetchSprintsForProduct(12, options)).rejects.toThrow('network 404');
});

test('all sprint targets are read across pages so sprints after the first 250 stay selectable', async () => {
  const sprint = (id: number) => ({ id, name: `Sprint ${id}` });
  reply({
    items: Array.from({ length: 250 }, (_, i) => sprint(i + 1)),
    page: 1,
    pageSize: 250,
    totalCount: 251,
    totalPages: 2,
  });
  reply({ items: [sprint(251)], page: 2, pageSize: 250, totalCount: 251, totalPages: 2 });
  const all = await api.fetchAllSprintsForProduct(12);
  expect(all).toHaveLength(251);
  expect(all[250]).toMatchObject({ id: 251 });
  expect(fetchMock.mock.calls.map(call => String(call[0]))).toEqual([
    expect.stringContaining('page=1&pageSize=250'),
    expect.stringContaining('page=2&pageSize=250'),
  ]);
});

test('sprint task readers preserve full task order, default paging, and request options', async () => {
  const response = { data: [task(23), task(7)], totalCount: 22 };
  reply(response);
  const result = await legacy.fetchTasksBySprint(12, 4);
  reply(response);
  await expect(api.fetchTasksBySprint(12, 4)).resolves.toEqual(result);
  expect(result.items.map(item => item.id)).toEqual([23, 7]);
  expect(result).toMatchObject({ page: 1, pageSize: 2, totalCount: 22, totalPages: 11 });
  expect(fetchMock.mock.calls).toEqual([
    [expect.stringContaining('/api/tasks/by-sprint?productId=12&sprintId=4&page=1&pageSize=20')],
    [expect.stringContaining('/api/tasks/by-sprint?productId=12&sprintId=4&page=1&pageSize=20')],
  ]);
});

test.each([
  [() => legacy.fetchTasksBySprint(12, 4), () => api.fetchTasksBySprint(12, 4), { items: [] }],
  [() => legacy.fetchTasksForProduct(12), () => api.fetchTasksForProduct(12), []],
])(
  'preserves strict legacy parsing, public empty fallback, and the typed public 403',
  async (readLegacy, readApi, empty) => {
    fetchMock.mockResolvedValueOnce(new Response('{'));
    await expect(readLegacy()).rejects.toBeInstanceOf(SyntaxError);
    fetchMock.mockResolvedValueOnce(new Response('{'));
    await expect(readApi()).resolves.toMatchObject(empty);

    reply({}, 403);
    await expect(readLegacy()).rejects.toHaveProperty('name', 'Error');
    reply({ message: 'provider detail' }, 403);
    const failed = readApi();
    await expect(failed).rejects.toBeInstanceOf(TaskApiError);
    await expect(failed).rejects.toHaveProperty('status', 403);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  },
);

test('product reads retain full fields, result order and the current-sprint query', async () => {
  const response = {
    items: [task(23, { description: 'Full detail', comments: [{ id: 4, text: 'Comment' }] }), task(7)],
  };
  const options = { currentSprintOnly: true };
  reply(response);
  const result = await legacy.fetchTasksForProduct(12, options);
  reply(response);
  await expect(api.fetchTasksForProduct(12, options)).resolves.toEqual(result);
  expect(result.map((item: { id: number }) => item.id)).toEqual([23, 7]);
  expect(result[0]).toMatchObject({ description: 'Full detail', comments: [{ text: 'Comment' }] });
  expect(fetchMock.mock.calls).toEqual([
    [expect.stringContaining('/api/tasks?productId=12&currentSprintOnly=true')],
    [expect.stringContaining('/api/tasks?productId=12&currentSprintOnly=true')],
  ]);
});

test.each([legacy.fetchBacklogTasksForProduct, api.fetchBacklogTasksForProduct])(
  'full backlog filters both sprint associations without changing the one-request order',
  async read => {
    reply([
      task(23, { sprintIds: [4] }),
      task(7, { sprintId: 4 }),
      task(5),
      task(1, { sprintId: null, sprintIds: [] }),
    ]);
    expect((await read(12)).map((item: { id: number }) => item.id)).toEqual([5, 1]);
    expect(fetchMock.mock.calls).toEqual([[expect.stringContaining('/api/tasks?productId=12')]]);
  },
);
