import React from 'react';

/** Closes a menu when the mouse goes down outside `rootRef`. `close` must keep its identity while the menu is open. */
export function useCloseOnOutsideClick(open: boolean, rootRef: React.RefObject<HTMLElement | null>, close: () => void) {
  React.useEffect(() => {
    if (!open) return;
    const closeWhenOutside = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('mousedown', closeWhenOutside);
    return () => document.removeEventListener('mousedown', closeWhenOutside);
  }, [open, rootRef, close]);
}
