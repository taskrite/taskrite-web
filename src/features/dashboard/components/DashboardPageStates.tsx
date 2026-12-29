import type { ReactNode } from 'react';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { DashboardCopy } from '../utils/dashboardCopy';
import type { ThemeMode } from './toneClasses';

type StateProps = { theme: ThemeMode; copy: DashboardCopy };

/** Page frame of the states without a dashboard. */
export function DashboardPageCanvas({ theme, children }: { theme: ThemeMode; children: ReactNode }) {
  const { foundation } = getWorkspaceStyles(theme);
  return <div className={`min-h-full w-full min-w-0 px-4 py-4 sm:px-6 ${foundation.pageCanvas}`}>{children}</div>;
}

export function NoProductMessage({ theme, copy }: StateProps) {
  const { surface, textSecondary } = getWorkspaceStyles(theme);
  return <div className={`rounded-xl border p-6 text-sm ${surface} ${textSecondary}`}>{copy.noProduct}</div>;
}

const SKELETON_CARDS = [0, 1, 2, 3];

export function DashboardSkeleton({ theme, copy }: StateProps) {
  const { surface } = getWorkspaceStyles(theme);
  const cardClass = `rounded-lg border motion-safe:animate-pulse ${surface}`;
  return (
    <div role="status" aria-label={copy.loading} className="space-y-4">
      <span className="sr-only">{copy.loading}</span>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {SKELETON_CARDS.map(key => (
          <div key={key} className={`h-28 ${cardClass}`} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {SKELETON_CARDS.map(key => (
          <div key={key} className={`h-56 ${cardClass}`} />
        ))}
      </div>
    </div>
  );
}

type FailureProps = StateProps & { message: string; onRetry: () => void };

/** Neither access nor data could be read. */
export function DashboardLoadError({ theme, copy, message, onRetry }: FailureProps) {
  const { surface, textPrimary, textSecondary } = getWorkspaceStyles(theme);
  return (
    <div role="alert" className={`rounded-xl border p-6 ${surface}`}>
      <h1 className={`text-lg font-semibold ${textPrimary}`}>{copy.errorTitle}</h1>
      <p className={`mt-2 text-sm ${textSecondary}`}>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white"
      >
        {copy.retry}
      </button>
    </div>
  );
}

/** Access is confirmed but the statistics failed: stands in for the widgets below the normal page header. */
export function DashboardStatsError({ theme, copy, message, retrying, onRetry }: FailureProps & { retrying: boolean }) {
  const { surface, textPrimary, textSecondary } = getWorkspaceStyles(theme);
  return (
    <section aria-busy={retrying || undefined} className={`rounded-xl border p-6 ${surface}`}>
      <div role="alert">
        <h2 className={`text-lg font-semibold ${textPrimary}`}>{copy.errorTitle}</h2>
        <p className={`mt-2 text-sm ${textSecondary}`}>{message}</p>
      </div>
      <button
        type="button"
        disabled={retrying}
        onClick={onRetry}
        className="mt-4 rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {copy.retry}
      </button>
    </section>
  );
}
