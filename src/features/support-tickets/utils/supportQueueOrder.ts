/**
 * Remembers the order of the last directory page the user saw, so the detail page can offer
 * previous/next without loading the queue again. Scoped by user/workspace and by the filter query.
 */
const PREFIX = 'taskrite:support-order:';

export function rememberQueueOrder(scope: string, suffix: string, ids: number[]) {
  try {
    sessionStorage.setItem(`${PREFIX}${scope}:${suffix}`, JSON.stringify(ids.slice(0, 200)));
  } catch {
    /* best effort */
  }
}

export function queueNeighbours(scope: string, suffix: string, id: number) {
  let ids: number[] = [];
  try {
    const raw = JSON.parse(sessionStorage.getItem(`${PREFIX}${scope}:${suffix}`) || '[]');
    if (Array.isArray(raw)) ids = raw.filter((value): value is number => Number.isInteger(value) && value > 0);
  } catch {
    ids = [];
  }
  const index = ids.indexOf(id);
  if (index < 0) return null;
  return {
    index,
    total: ids.length,
    previous: index > 0 ? ids[index - 1] : null,
    next: index < ids.length - 1 ? ids[index + 1] : null,
  };
}

/** True when the key press comes from a place where letters are typed, so shortcuts must stay out of the way. */
export function isTypingTarget(target: EventTarget | null) {
  const element = target as HTMLElement | null;
  if (!element || typeof element.closest !== 'function') return false;
  return Boolean(
    element.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"], [role="textbox"]'),
  );
}

/** Single-key shortcuts never fire while typing, with a modifier key, or while an overlay matching the selector is open. */
export function isShortcutBlocked(event: KeyboardEvent, overlaySelector: string) {
  return (
    event.defaultPrevented ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    isTypingTarget(event.target) ||
    document.querySelector(overlaySelector) !== null
  );
}

/**
 * In the list view a new request, or a change to a request that is not on screen, is announced
 * instead of reshuffling the rows being read. Deletions, visible rows, the detail view, an empty
 * list and the user's own fresh creation refresh immediately as before.
 */
export function shouldHoldRealtimeChange(input: {
  isDetail: boolean;
  action: string;
  ticketId: number | null;
  visibleIds: number[];
  msSinceOwnCreate: number;
  graceMs: number;
}) {
  if (
    input.isDetail ||
    input.action === 'deleted' ||
    input.msSinceOwnCreate <= input.graceMs ||
    input.visibleIds.length === 0
  )
    return false;
  return input.action === 'created' || (input.ticketId != null && !input.visibleIds.includes(input.ticketId));
}
