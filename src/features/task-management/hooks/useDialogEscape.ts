import { useEffect } from 'react';

type EscapableDialog = {
  open: boolean;
  /** Has to be stable; left out when the dialog handles Escape itself. */
  close?: () => void;
};

/** Escape closes the first open dialog of the list. */
export function useDialogEscape(dialogs: EscapableDialog[]) {
  const topDialog = dialogs.find(dialog => dialog.open);
  const closeTopDialog = topDialog?.close;

  useEffect(() => {
    if (!closeTopDialog) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) closeTopDialog();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [closeTopDialog]);
}
