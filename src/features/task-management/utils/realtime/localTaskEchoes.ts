/**
 * Tasks created from this browser are announced by the save itself ("Task created"). The realtime "task created"
 * event for the same task arrives a moment later (sometimes before the HTTP response) and would show a second
 * notification for one action. Saves register the title they are creating; the realtime handler skips the
 * notification for a matching task created within a short window.
 */
const ECHO_WINDOW_MS = 15_000;
const pending: Array<{ title: string; at: number }> = [];

const normalize = (title: string | null | undefined) => (title ?? '').trim().toLocaleLowerCase();

function prune(now: number) {
  while (pending.length && now - pending[0].at > ECHO_WINDOW_MS) pending.shift();
}

export function expectLocalTaskCreate(title: string | null | undefined, now = Date.now()) {
  prune(now);
  pending.push({ title: normalize(title), at: now });
}

/** True (once) when a realtime "task created" event matches a task this browser just created. */
export function consumeLocalTaskCreate(title: string | null | undefined, now = Date.now()): boolean {
  prune(now);
  const index = pending.findIndex(entry => entry.title === normalize(title));
  if (index < 0) return false;
  pending.splice(index, 1);
  return true;
}
