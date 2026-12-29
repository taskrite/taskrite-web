import { deleteEmbeddedTask, type EmbeddedTaskDeleteOptions } from '../embeddedTaskDelete';

function setup(overrides: Partial<EmbeddedTaskDeleteOptions> = {}) {
  const calls: string[] = [];
  const options: EmbeddedTaskDeleteOptions = {
    id: 42,
    revision: 'r7',
    deletedIds: new Set<number>(),
    request: jest.fn(async () => {
      calls.push('request');
    }),
    isScopeExpired: () => false,
    onDeleted: jest.fn(() => calls.push('deleted')),
    onFailed: jest.fn(() => calls.push('failed')),
    onClose: jest.fn(() => calls.push('close')),
    ...overrides,
  };
  return { options, calls };
}

describe('deleteEmbeddedTask (delete from the backlog detail)', () => {
  test('deletes right away with the revision, then notifies and closes the detail in that order', async () => {
    const { options, calls } = setup();
    await expect(deleteEmbeddedTask(options)).resolves.toBe(true);
    expect(options.request).toHaveBeenCalledWith(42, 'r7');
    expect(calls).toEqual(['request', 'deleted', 'close']);
    expect(options.deletedIds.has(42)).toBe(true);
  });

  test('marks the task as deleted before the request so an early realtime event is ignored', async () => {
    const deletedIds = new Set<number>();
    let markedDuringRequest = false;
    const { options } = setup({
      deletedIds,
      request: async () => {
        markedDuringRequest = deletedIds.has(42);
      },
    });
    await deleteEmbeddedTask(options);
    expect(markedDuringRequest).toBe(true);
  });

  test('on failure keeps the detail open, unmarks the task and reports the error', async () => {
    const failure = new Error('conflict');
    const { options } = setup({
      request: async () => {
        throw failure;
      },
    });
    await expect(deleteEmbeddedTask(options)).resolves.toBe(false);
    expect(options.deletedIds.has(42)).toBe(false);
    expect(options.onFailed).toHaveBeenCalledWith(failure);
    expect(options.onDeleted).not.toHaveBeenCalled();
    expect(options.onClose).not.toHaveBeenCalled();
  });

  test('stays silent when the session scope expired during the request', async () => {
    const { options } = setup({
      request: async () => {
        throw new Error('scope');
      },
      isScopeExpired: () => true,
    });
    await expect(deleteEmbeddedTask(options)).resolves.toBe(false);
    expect(options.onFailed).not.toHaveBeenCalled();
    expect(options.onClose).not.toHaveBeenCalled();
  });
});
