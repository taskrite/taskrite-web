export const GRID_BREAKPOINTS = { lg: 1100, md: 996, sm: 640, xs: 480, xxs: 0 };
export const GRID_COLUMNS_BY_BREAKPOINT = { lg: 12, md: 8, sm: 6, xs: 4, xxs: 2 };

export type GridBreakpoint = keyof typeof GRID_BREAKPOINTS;

const WIDEST_FIRST: GridBreakpoint[] = ['lg', 'md', 'sm', 'xs', 'xxs'];

export function breakpointFor(width: number): GridBreakpoint {
  return WIDEST_FIRST.find(name => width >= GRID_BREAKPOINTS[name]) ?? 'xxs';
}
