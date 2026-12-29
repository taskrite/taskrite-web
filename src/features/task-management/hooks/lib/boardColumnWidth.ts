/** Width of the slim "add column" rail button after the last column. */
export const BOARD_UTILITY_COLUMN_WIDTH = 44;

const MIN_WIDTH = 248;
const MAX_WIDTH = 320;
const MAX_PHONE_WIDTH = 288;
const PHONE_BREAKPOINT = 640;
/** Used until the board has been measured or has columns. */
const FALLBACK_WIDTH = 300;
const COLUMN_GAP = 12;
/** Scroller padding (px-5, 40px) plus room for a vertical scrollbar that may appear after measuring. */
const BOARD_PADDING = 52;
const RAIL_WIDTH = BOARD_UTILITY_COLUMN_WIDTH + COLUMN_GAP;

/**
 * Columns share the visible board width so a standard 4-5 column workflow fits without horizontal scrolling; they
 * never shrink below a readable card width and scroll horizontally only when the workflow has more columns than fit.
 */
export function fitBoardColumnWidth(viewportWidth: number, columnCount: number): number {
  if (!viewportWidth || columnCount <= 0) return FALLBACK_WIDTH;
  if (viewportWidth < PHONE_BREAKPOINT) {
    return Math.max(MIN_WIDTH, Math.min(MAX_PHONE_WIDTH, viewportWidth - BOARD_PADDING));
  }
  const columnsWidth = viewportWidth - BOARD_PADDING - RAIL_WIDTH - COLUMN_GAP * (columnCount - 1);
  return Math.max(MIN_WIDTH, Math.min(MAX_WIDTH, Math.floor(columnsWidth / columnCount)));
}
