/** Serialize local move intents per task. This is not a server/global revision. */
export function createTaskMoveQueue() {
  const tails = new Map<string, Promise<void>>();
  return {
    run<T>(key: string, action: () => Promise<T>): Promise<T> {
      const result = (tails.get(key) ?? Promise.resolve()).then(action);
      const tail = result.then(
        () => {},
        () => {},
      );
      tails.set(key, tail);
      void tail.then(() => {
        if (tails.get(key) === tail) tails.delete(key);
      });
      return result;
    },
  };
}
