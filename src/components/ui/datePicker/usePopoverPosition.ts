import React from 'react';

const POPOVER_WIDTH = 312;
/** Used until the calendar is mounted and can be measured. */
const FALLBACK_HEIGHT = 360;
const VIEWPORT_MARGIN = 12;
const ANCHOR_GAP = 8;

/** Keeps the calendar next to its input, inside the viewport, above the input when there is no room below. */
export function usePopoverPosition(
  anchorRef: React.RefObject<HTMLElement | null>,
  open: boolean,
  popoverRef: React.RefObject<HTMLElement | null>,
) {
  const [style, setStyle] = React.useState<React.CSSProperties>({});

  React.useLayoutEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      const left = Math.min(
        Math.max(VIEWPORT_MARGIN, rect.left),
        Math.max(VIEWPORT_MARGIN, window.innerWidth - POPOVER_WIDTH - VIEWPORT_MARGIN),
      );
      // Use the calendar's real height: a fixed guess left a gap or covered the fields above the input.
      const height = popoverRef.current?.offsetHeight || FALLBACK_HEIGHT;
      const below = rect.bottom + ANCHOR_GAP;
      const fitsBelow = below + height <= window.innerHeight - VIEWPORT_MARGIN;
      const top = fitsBelow ? below : Math.max(VIEWPORT_MARGIN, rect.top - height - ANCHOR_GAP);
      setStyle({ position: 'fixed', top, left, width: POPOVER_WIDTH, zIndex: 90 });
    };

    update();
    // The calendar mounts in this same commit; measure again once it has its real height.
    const frame = window.requestAnimationFrame(update);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [anchorRef, open, popoverRef]);

  return style;
}
