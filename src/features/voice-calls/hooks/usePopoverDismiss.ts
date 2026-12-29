import { useEffect, useRef } from 'react';

/** Closes an open popover on Escape and on a press outside its boundary. `onDismiss` must be stable. */
export function usePopoverDismiss(
  open: boolean,
  boundary: () => HTMLElement | null | undefined,
  onDismiss: () => void,
) {
  const latestBoundary = useRef(boundary);
  latestBoundary.current = boundary;
  useEffect(() => {
    if (!open) return;
    const pressed = (event: MouseEvent) => {
      if (!latestBoundary.current()?.contains(event.target as Node)) onDismiss();
    };
    const keyPressed = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDismiss();
    };
    document.addEventListener('mousedown', pressed);
    document.addEventListener('keydown', keyPressed);
    return () => {
      document.removeEventListener('mousedown', pressed);
      document.removeEventListener('keydown', keyPressed);
    };
  }, [open, onDismiss]);
}
