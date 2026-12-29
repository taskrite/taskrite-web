import { acquireProductGroup, waitForProductGroup } from '../productGroupSubscription';

test('embedded detail and backlog share one product group membership', async () => {
  const invoke = jest.fn().mockResolvedValue(undefined);
  const connection = { invoke } as any;
  const releaseBacklog = acquireProductGroup(connection, 9);
  const releaseDetail = acquireProductGroup(connection, 9);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(invoke).toHaveBeenCalledTimes(1);
  expect(invoke).toHaveBeenCalledWith('JoinProductGroup', 9);
  releaseDetail();
  await Promise.resolve();
  expect(invoke).toHaveBeenCalledTimes(1);
  releaseBacklog();
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(invoke).toHaveBeenCalledWith('LeaveProductGroup', 9);
});

test('rapid release and reacquire keeps join/leave operations ordered', async () => {
  const calls: string[] = [];
  const connection = {
    invoke: jest.fn(async (method: string) => {
      calls.push(method);
    }),
  } as any;
  acquireProductGroup(connection, 4)();
  const release = acquireProductGroup(connection, 4);
  await new Promise(resolve => setTimeout(resolve, 0));
  expect(calls).toEqual(['JoinProductGroup', 'LeaveProductGroup', 'JoinProductGroup']);
  release();
});

test('recovery waits for the server group join acknowledgement', async () => {
  let acknowledge!: () => void;
  const connection = {
    invoke: jest.fn(
      () =>
        new Promise<void>(resolve => {
          acknowledge = resolve;
        }),
    ),
  } as any;
  acquireProductGroup(connection, 8);
  let recovered = false;
  const ready = waitForProductGroup(connection, 8).then(() => {
    recovered = true;
  });
  await Promise.resolve();
  await Promise.resolve();
  expect(recovered).toBe(false);
  acknowledge();
  await ready;
  expect(recovered).toBe(true);
});
