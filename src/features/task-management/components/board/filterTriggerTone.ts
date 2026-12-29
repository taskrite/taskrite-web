/** Colours of a toolbar filter button, highlighted while its filter is active. */
export function filterTriggerTone(theme: string, active: boolean): string {
  if (theme === 'dark')
    return active ? 'border-sky-500/40 bg-sky-500/15 text-sky-200' : 'border-slate-700 bg-slate-900 text-slate-300';
  return active ? 'border-sky-200 bg-sky-50 text-sky-700' : 'border-slate-200 bg-white text-slate-700';
}
