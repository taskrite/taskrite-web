import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ThemeMode } from '../types';
import { CalendarIcon } from './CalendarIcons';

const SKELETON_CARDS = 6;

export function PlannerLoadingSkeleton({ theme }: { theme: ThemeMode }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {Array.from({ length: SKELETON_CARDS }).map((_, index) => (
        <div key={index} className={`animate-pulse rounded-xl border p-4 ${workspace.surface}`} aria-hidden="true">
          <div className={`h-4 w-24 rounded-full ${workspace.isDark ? 'bg-slate-800' : 'bg-slate-200'}`} />
          <div className="mt-4 space-y-3">
            <div className={`h-16 rounded-lg ${workspace.isDark ? 'bg-slate-800/80' : 'bg-slate-100'}`} />
            <div className={`h-16 rounded-lg ${workspace.isDark ? 'bg-slate-800/65' : 'bg-slate-50'}`} />
            <div className={`h-16 rounded-lg ${workspace.isDark ? 'bg-slate-800/55' : 'bg-slate-100/80'}`} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function EmptyPlannerState({
  theme,
  title,
  description,
}: {
  theme: ThemeMode;
  title: string;
  description: string;
}) {
  const workspace = getWorkspaceStyles(theme);

  return (
    <div className={`rounded-xl border border-dashed p-8 text-center ${workspace.surface}`}>
      <div
        className={`mx-auto inline-flex h-14 w-14 items-center justify-center rounded-xl border ${workspace.badgeAccent}`}
      >
        <CalendarIcon />
      </div>
      <h3 className={`mt-4 text-lg font-semibold ${workspace.textPrimary}`}>{title}</h3>
      <p className={`mx-auto mt-2 max-w-md text-sm leading-6 ${workspace.textSecondary}`}>{description}</p>
    </div>
  );
}
