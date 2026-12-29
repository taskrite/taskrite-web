type Entry = { count: number; queue: Promise<void> };
/**
 * The slice of a SignalR connection that realtime hooks use. A real HubConnection satisfies it, and so do
 * the lightweight fakes in tests.
 */
export type RealtimeConnection = {
  on(event: string, handler: (payload: unknown) => void): unknown;
  off(event: string, handler: (payload: unknown) => void): unknown;
  invoke(method: string, ...args: unknown[]): Promise<unknown>;
};
type GroupConnection = Pick<RealtimeConnection, 'invoke'>;
const subscriptions = new WeakMap<GroupConnection, Map<number, Entry>>();

/** Recovery reads must follow the join acknowledgement to close the reconnect event gap. */
export function waitForProductGroup(connection: GroupConnection, productId: number): Promise<void> {
  return subscriptions.get(connection)?.get(productId)?.queue ?? Promise.resolve();
}

/** Share one SignalR group membership while Board and embedded detail are mounted together. */
export function acquireProductGroup(
  connection: GroupConnection,
  productId: number,
  onJoinError?: (error: unknown) => void,
): () => void {
  let groups = subscriptions.get(connection);
  if (!groups) {
    groups = new Map();
    subscriptions.set(connection, groups);
  }
  let entry = groups.get(productId);
  if (!entry) {
    entry = { count: 0, queue: Promise.resolve() };
    groups.set(productId, entry);
  }
  if (entry.count === 0) {
    entry.queue = entry.queue
      .then(async () => {
        await connection.invoke('JoinProductGroup', productId);
      })
      .catch(error => {
        if (onJoinError) onJoinError(error);
        else console.error('JoinProductGroup failed', error);
      });
  }
  entry.count += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    entry!.count -= 1;
    if (entry!.count === 0) {
      entry!.queue = entry!.queue
        .then(async () => {
          await connection.invoke('LeaveProductGroup', productId);
        })
        .catch(() => {
          /* Disconnection already removed membership. */
        });
      void entry!.queue.then(() => {
        if (entry!.count === 0 && groups!.get(productId) === entry) groups!.delete(productId);
      });
    }
  };
}
