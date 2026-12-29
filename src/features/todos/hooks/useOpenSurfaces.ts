import React from 'react';
import type { Status } from '../types';

/** A completion waiting for the user, because the checklist still has open items. */
export type PendingCompletion = { todoId: number; title: string; incompleteCount: number; totalCount: number };
export type EditorTarget = { mode: 'create' } | { mode: 'edit'; id: number };

type OpenSurfaces = {
  selectedId: number | null;
  editor: EditorTarget | null;
  pendingDeleteId: number | null;
  pendingCompletion: PendingCompletion | null;
  undoMove: { id: number; status: Status } | null;
  filtersOpen: boolean;
  quickCreateStatus: Status | null;
  quickCreateTitle: string;
};

const ALL_CLOSED: OpenSurfaces = {
  selectedId: null,
  editor: null,
  pendingDeleteId: null,
  pendingCompletion: null,
  undoMove: null,
  filtersOpen: false,
  quickCreateStatus: null,
  quickCreateTitle: '',
};

/** Panels, dialogs and prompts opened on top of the task list. They close together when access is lost. */
export function useOpenSurfaces() {
  const [open, setOpen] = React.useState(ALL_CLOSED);
  const actions = React.useMemo(
    () => ({
      show: (patch: Partial<OpenSurfaces>) => setOpen(prev => ({ ...prev, ...patch })),
      toggleFilters: () => setOpen(prev => ({ ...prev, filtersOpen: !prev.filtersOpen })),
      /** Closes the detail panel only when it shows this task. */
      deselect: (todoId: number) =>
        setOpen(prev => (prev.selectedId === todoId ? { ...prev, selectedId: null } : prev)),
      closeAll: () => setOpen(ALL_CLOSED),
    }),
    [],
  );
  return { open, ...actions };
}

export type Surfaces = ReturnType<typeof useOpenSurfaces>;
