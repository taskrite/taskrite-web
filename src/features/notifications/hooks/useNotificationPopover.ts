import React from 'react';

/** Match the panel's class name: 24rem wide, at least 8px away from the window edges. */
const PANEL_WIDTH = 384;
const EDGE_GAP = 8;

/** Placement, initial focus and dismissal (outside press, Escape) of the notification panel. `close` must be stable. */
export function useNotificationPopover(open: boolean, close: () => void) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const panelRef = React.useRef<HTMLDivElement>(null);
  const [left, setLeft] = React.useState(EDGE_GAP);

  React.useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (!panelRef.current?.contains(event.target as Node) && !triggerRef.current?.contains(event.target as Node))
        close();
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close();
        triggerRef.current?.focus();
      }
    };
    const updatePlacement = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(PANEL_WIDTH, window.innerWidth - 2 * EDGE_GAP);
      setLeft(Math.max(EDGE_GAP, Math.min(rect.right - width, window.innerWidth - width - EDGE_GAP)));
    };
    updatePlacement();
    panelRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    window.addEventListener('resize', updatePlacement);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
      window.removeEventListener('resize', updatePlacement);
    };
  }, [open, close]);

  return { triggerRef, panelRef, left };
}
