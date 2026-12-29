/**
 * Deleting from a detail that is open over another page (the backlog). Closing the detail unmounts the
 * workspace, so a deferred (undoable) delete would race the host page's reload: delete now, then close so
 * the page reloads without the task. The id is marked first: the realtime "task deleted" event can arrive
 * before the response and must not toast again.
 */
export type EmbeddedTaskDeleteOptions = {
  id: number;
  revision?: string;
  deletedIds: Set<number>;
  request: (id: number, revision?: string) => Promise<unknown>;
  isScopeExpired: (error: unknown) => boolean;
  onDeleted: () => void;
  onFailed: (error: unknown) => void;
  onClose?: () => void;
};

export async function deleteEmbeddedTask(options: EmbeddedTaskDeleteOptions): Promise<boolean> {
  const { id, revision, deletedIds, request, isScopeExpired, onDeleted, onFailed, onClose } = options;
  deletedIds.add(id);
  try {
    await request(id, revision);
  } catch (error) {
    deletedIds.delete(id);
    if (!isScopeExpired(error)) onFailed(error);
    return false;
  }
  onDeleted();
  onClose?.();
  return true;
}
