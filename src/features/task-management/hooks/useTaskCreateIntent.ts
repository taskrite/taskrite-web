import React from 'react';
import type { NavigateFunction } from 'react-router-dom';
import { readTaskDraft, type TaskDraft } from '@/features/cross-links/crossLinks';

export function useTaskCreateIntent({
  search,
  pathname,
  state,
  ready,
  productId,
  formOpen,
  hasSprint,
  navigate,
  onOpen,
  onNoSprint,
}: {
  search: string;
  pathname: string;
  ready: boolean;
  productId: number | null;
  formOpen: boolean;
  hasSprint: boolean;
  /** Router state; may carry a prefilled draft (e.g. "create task from chat message"). Never put drafts in the URL. */
  state?: unknown;
  navigate: NavigateFunction;
  onOpen: (backlog: boolean, draft: TaskDraft | null) => void;
  onNoSprint: () => void;
}) {
  const consumed = React.useRef(false);
  React.useEffect(() => {
    const params = new URLSearchParams(search);
    if (params.get('newTask') !== '1') {
      consumed.current = false;
      return;
    }
    if (!ready || consumed.current || !productId) return;
    consumed.current = true;
    const expected = params.get('createProductId');
    const backlog = params.get('backlog') === '1' || !hasSprint;
    const draft = readTaskDraft(state);
    params.delete('newTask');
    params.delete('backlog');
    params.delete('createProductId');
    navigate({ pathname, search: params.toString() ? `?${params}` : '' }, { replace: true });
    if ((expected !== null && Number(expected) !== productId) || formOpen) return;
    onOpen(backlog, draft);
    if (backlog && !hasSprint) onNoSprint();
  }, [search, pathname, state, ready, productId, formOpen, hasSprint, navigate, onOpen, onNoSprint]);
}
