import { authFetch } from '@/lib/api/apiClient';
import { createTaskBranch, deleteTask } from '../taskApi';

jest.mock('@/lib/api/apiClient', () => ({ authFetch: jest.fn() }));
beforeEach(() => jest.mocked(authFetch).mockReset());

test('unknown remote result cannot be interpreted as a linked branch', async () => {
  jest
    .mocked(authFetch)
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ operationState: 'Unknown', operationId: 'owned-operation', remoteOutcomeKnown: false }),
        { status: 202, headers: { 'content-type': 'application/json' } },
      ),
    );
  await expect(createTaskBranch({ taskId: 1, expectedRevision: '0x000000000000000A' })).rejects.toMatchObject({
    status: 202,
    code: 'branch_outcome_unknown',
    message: expect.stringContaining('Check the operation before resubmitting'),
  });
  expect(authFetch).toHaveBeenCalledTimes(1);
});

test('completed branch returns exact canonical revision and actual operation branch name', async () => {
  const response = {
    operationState: 'Completed',
    revision: '0x000000000000000B',
    branchName: 'owned-tr-operation',
    task: { id: 1, revision: '0x000000000000000B' },
  };
  jest
    .mocked(authFetch)
    .mockResolvedValueOnce(
      new Response(JSON.stringify(response), { status: 200, headers: { 'content-type': 'application/json' } }),
    );
  await expect(
    createTaskBranch({ taskId: 1, branchName: 'owned', expectedRevision: '0x000000000000000A' }),
  ).resolves.toEqual(response);
  expect(JSON.parse(jest.mocked(authFetch).mock.calls[0][1]!.body as string).expectedRevision).toBe(
    '0x000000000000000A',
  );
});

test('delete sends the exact server precondition and leaves legacy requests unversioned', async () => {
  jest.mocked(authFetch).mockResolvedValue(new Response('', { status: 200 }));
  await deleteTask(1, '0x000000000000000A');
  await deleteTask(2);
  expect(jest.mocked(authFetch).mock.calls[0][1]).toMatchObject({
    method: 'DELETE',
    headers: { 'If-Match': '"0x000000000000000A"' },
  });
  expect(jest.mocked(authFetch).mock.calls[1][1]).toEqual({ method: 'DELETE' });
});
