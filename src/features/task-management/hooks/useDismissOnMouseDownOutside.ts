import { useEffect, useRef, type RefObject } from 'react';

/** Calls `onDismiss` when the mouse is pressed outside the element while it is open. */
export function useDismissOnMouseDownOutside(open: boolean, ref: RefObject<HTMLElement | null>, onDismiss: () => void) {
  const latestDismiss = useRef(onDismiss);
  latestDismiss.current = onDismiss;
  useEffect(() => {
    if (!open) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (!ref.current?.contains(event.target as Node)) latestDismiss.current();
    };

    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [open, ref]);
}
