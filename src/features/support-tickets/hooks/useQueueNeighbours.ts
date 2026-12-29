import React from 'react';
import { useNavigate } from 'react-router-dom';
import { isShortcutBlocked, queueNeighbours } from '../utils/supportQueueOrder';

/** Previous and next ticket of the list the user came from, reachable with the `[` and `]` keys. */
export function useQueueNeighbours(
  orderScope: string,
  listQuery: string,
  ticketId: number | null,
  detailHref: (id: number) => string,
) {
  const navigate = useNavigate();
  const neighbours = ticketId ? queueNeighbours(orderScope, listQuery, ticketId) : null;
  const previousHref = neighbours?.previous ? detailHref(neighbours.previous) : null;
  const nextHref = neighbours?.next ? detailHref(neighbours.next) : null;

  React.useEffect(() => {
    if (!previousHref && !nextHref) return;
    const hrefByKey: Record<string, string | null> = { '[': previousHref, ']': nextHref };
    const onKey = (event: KeyboardEvent) => {
      if (isShortcutBlocked(event, '[role="dialog"], [role="menu"]')) return;
      const target = hrefByKey[event.key];
      if (!target) return;
      event.preventDefault();
      navigate(target);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [previousHref, nextHref, navigate]);

  return neighbours && { position: neighbours.index + 1, total: neighbours.total, previousHref, nextHref };
}
