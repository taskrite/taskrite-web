import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { AuditLogCopy } from '../../utils/auditLogCopy';
import { AuditIcon } from './AuditIcon';

type Theme = 'light' | 'dark';

const SKELETON_FILL: Record<Theme, string> = { light: 'bg-slate-200', dark: 'bg-slate-800' };
const ERROR_ICON: Record<Theme, string> = {
  light: 'border-red-200 bg-red-50 text-red-700',
  dark: 'border-red-500/20 bg-red-950/25 text-red-300',
};

export function AuditSkeleton({ theme }: { theme: Theme }) {
  return (
    <div className="space-y-0 p-4">
      {[0, 1, 2, 3, 4].map(index => (
        <div key={index} className="grid grid-cols-[42px_1fr_auto] gap-3 py-3">
          <div className={`h-9 w-9 animate-pulse rounded-xl ${SKELETON_FILL[theme]}`} />
          <div className="space-y-2">
            <div className={`h-4 w-3/5 animate-pulse rounded ${SKELETON_FILL[theme]}`} />
            <div className={`h-3 w-2/5 animate-pulse rounded ${SKELETON_FILL[theme]}`} />
          </div>
          <div className={`hidden h-7 w-28 animate-pulse rounded-full md:block ${SKELETON_FILL[theme]}`} />
        </div>
      ))}
    </div>
  );
}

export function AuditEmptyState({
  filtered,
  onClear,
  copy,
  theme,
}: {
  filtered: boolean;
  onClear: () => void;
  copy: AuditLogCopy;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className="px-6 py-12 text-center">
      <div className={`mx-auto flex h-11 w-11 items-center justify-center rounded-2xl border ${workspace.badge}`}>
        <AuditIcon name={filtered ? 'search' : 'activity'} className="h-5 w-5" />
      </div>
      <div className={`mt-4 text-sm font-semibold ${workspace.textPrimary}`}>
        {filtered ? copy.filteredEmptyTitle : copy.emptyTitle}
      </div>
      <p className={`mx-auto mt-2 max-w-md text-sm leading-6 ${workspace.textSecondary}`}>
        {filtered ? copy.filteredEmptyDescription : copy.emptyDescription}
      </p>
      {filtered ? (
        <button
          type="button"
          onClick={onClear}
          className={`mt-4 rounded-xl border px-3 py-2 text-sm font-semibold ${workspace.buttonSecondary}`}
        >
          {copy.clearFilters}
        </button>
      ) : null}
    </div>
  );
}

export function AuditErrorState({
  message,
  onRetry,
  copy,
  theme,
  compact = false,
}: {
  message: string;
  onRetry: () => void;
  copy: AuditLogCopy;
  theme: Theme;
  compact?: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`${compact ? 'rounded-[16px] border p-4' : 'p-5'} ${compact ? workspace.surfaceSoft : ''}`}>
      <div className={`flex items-start gap-3 ${workspace.textSecondary}`}>
        <span
          className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${ERROR_ICON[theme]}`}
        >
          <AuditIcon name="failed" className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{message}</div>
          <button
            type="button"
            onClick={onRetry}
            className={`mt-2 rounded-lg border px-3 py-1.5 text-xs font-semibold ${workspace.buttonSecondary}`}
          >
            {copy.retry}
          </button>
        </div>
      </div>
    </div>
  );
}
