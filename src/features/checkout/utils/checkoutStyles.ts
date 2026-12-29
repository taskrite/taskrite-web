import { getWorkspaceStyles } from '@/design-system/workspaceStyles';

export type ThemeMode = 'light' | 'dark';

/** Raised surface of the main checkout blocks (stepper, step body, summary). */
export function panelClass(theme: ThemeMode) {
  return theme === 'dark' ? 'bg-slate-900/72 shadow-[0_18px_50px_rgba(0,0,0,0.18)]' : 'bg-white shadow-sm';
}

/** Muted surface of a card that sits inside a panel. */
export function insetClass(theme: ThemeMode) {
  return theme === 'dark' ? 'bg-slate-950/35' : 'bg-slate-50/70';
}

/** Surface of a card the customer can pick (billing profile, billing type). */
export function optionClass(theme: ThemeMode) {
  return theme === 'dark' ? 'bg-slate-950/35' : 'bg-white';
}

export function optionBorderClass(theme: ThemeMode, selected: boolean) {
  return selected ? 'border-blue-500 ring-2 ring-blue-500/10' : getWorkspaceStyles(theme).border;
}
