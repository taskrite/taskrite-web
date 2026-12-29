import React from 'react';
import { isShortcutBlocked } from '../utils/supportQueueOrder';

const ROW_STEP: Record<string, number> = { j: 1, k: -1 };

function focusSearch(root: HTMLElement, event: KeyboardEvent) {
  const search = root.querySelector<HTMLInputElement>('.support-directory-search input');
  if (!search) return;
  event.preventDefault();
  search.focus();
  search.select();
}

/** Ticket table keys: `/` searches, `j` and `k` move between the rows, `p` previews the focused one. */
export function useDirectoryShortcuts(
  rootRef: React.RefObject<HTMLElement | null>,
  enabled: boolean,
  onPreview?: (id: number) => void,
) {
  React.useEffect(() => {
    if (!enabled) return;
    const onKey = (event: KeyboardEvent) => {
      const root = rootRef.current;
      if (!root || isShortcutBlocked(event, '[role="dialog"]')) return;
      if (event.key === '/') {
        focusSearch(root, event);
        return;
      }
      const key = event.key.toLowerCase();
      if (!(key in ROW_STEP) && key !== 'p') return;
      const links = Array.from(root.querySelectorAll<HTMLAnchorElement>('.ticket-title-link'));
      if (!links.length) return;
      const current = links.indexOf(document.activeElement as HTMLAnchorElement);
      if (key === 'p') {
        const id = Number(links[current]?.dataset.ticketId);
        if (id && onPreview) {
          event.preventDefault();
          onPreview(id);
        }
        return;
      }
      event.preventDefault();
      const next = current < 0 ? 0 : Math.min(links.length - 1, Math.max(0, current + ROW_STEP[key]));
      links[next].focus();
      links[next].scrollIntoView?.({ block: 'nearest' });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [rootRef, enabled, onPreview]);
}
