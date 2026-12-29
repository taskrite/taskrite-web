const EDGE_MARGIN = 12;
const MENU_SIZE = { width: 210, height: 168 };
const PICKER_SIZE = { width: 320, height: 390 };
/** Distance of the composer from the bottom edge, for a picker opened without an anchor. */
const COMPOSER_OFFSET = 88;

export type Point = { x: number; y: number };

const clamp = (value: number, limit: number) => Math.max(EDGE_MARGIN, Math.min(value, limit));

/** Keeps a message menu of the usual size inside the window. */
export const menuPosition = ({ x, y }: Point): Point => ({
  x: clamp(x, window.innerWidth - MENU_SIZE.width - EDGE_MARGIN),
  y: clamp(y, window.innerHeight - MENU_SIZE.height - EDGE_MARGIN),
});

/** Opens the emoji picker below its anchor, or above it when there is no room below. */
export function emojiPickerPosition(anchor: DOMRect | null) {
  const { width, height } = PICKER_SIZE;
  const { innerWidth, innerHeight } = window;
  const anchorTop = anchor?.top ?? innerHeight - COMPOSER_OFFSET;
  const anchorBottom = anchor?.bottom ?? innerHeight - COMPOSER_OFFSET;
  const opensUp = innerHeight - anchorBottom < height + EDGE_MARGIN && anchorTop > height + EDGE_MARGIN;
  return {
    top: opensUp
      ? Math.max(EDGE_MARGIN, anchorTop - height - 8)
      : Math.min(anchorBottom + 8, innerHeight - height - EDGE_MARGIN),
    left: clamp(anchor?.left ?? 16, innerWidth - width - EDGE_MARGIN),
    width,
    maxHeight: Math.min(height, innerHeight - EDGE_MARGIN * 2),
  };
}

/** A pointer position as an empty rectangle, so a picker can be anchored to it. */
export const pointRect = ({ x, y }: Point) =>
  ({ left: x, right: x, top: y, bottom: y, width: 0, height: 0 }) as DOMRect;
