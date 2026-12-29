import type { CdnFile } from '../types';

// The HTTP upload response and SignalR echo describe the same persisted file.
// Match its ID, not its filename: two separate uploads may legitimately share a name.
export function upsertCdnFile(current: CdnFile[], incoming: CdnFile): CdnFile[] {
  const id = Number(incoming.id);
  if (!Number.isSafeInteger(id) || id <= 0) return current;
  const existing = current.find(file => Number(file.id) === id);
  const merged = { ...existing, ...incoming, id };
  if (!existing) return [merged, ...current];
  let inserted = false;
  return current.reduce<CdnFile[]>((files, file) => {
    if (Number(file.id) !== id) files.push(file);
    else if (!inserted) {
      files.push(merged);
      inserted = true;
    }
    return files;
  }, []);
}
