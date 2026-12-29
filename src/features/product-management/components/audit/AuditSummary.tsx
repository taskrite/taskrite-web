import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ProductAuditSummary } from '../../types';
import type { AuditLogCopy } from '../../utils/auditLogCopy';
import { formatAuditDate, type AuditIconName } from '../../utils/auditLogEvents';
import { AuditIcon } from './AuditIcon';

type Theme = 'light' | 'dark';

type MetricTone = 'critical' | 'warning';
type AuditMetric = { label: string; value: number; icon: AuditIconName; tone?: MetricTone };

const METRIC_TONES: Record<MetricTone, Record<Theme, string>> = {
  critical: { light: 'text-red-700', dark: 'text-red-300' },
  warning: { light: 'text-amber-700', dark: 'text-amber-300' },
};

/** Names the department whose history is shown. */
export function AuditScopeSummary({
  departmentName,
  lastEventAt,
  copy,
  theme,
}: {
  departmentName?: string;
  lastEventAt: string | null;
  copy: AuditLogCopy;
  theme: Theme;
}) {
  const workspace = getWorkspaceStyles(theme);

  return (
    <div
      className={`flex flex-col gap-3 rounded-[18px] border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${workspace.surfaceSoft}`}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${workspace.badge}`}>
          <AuditIcon name="activity" className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>
            {departmentName || copy.department}
          </div>
          <div className={`mt-0.5 text-xs ${workspace.textSecondary}`}>{copy.scopeSummary}</div>
        </div>
      </div>
      <div className={`text-xs ${workspace.textSecondary}`}>
        {copy.lastActivity}:{' '}
        <span className={workspace.textPrimary}>
          {lastEventAt ? formatAuditDate(lastEventAt, copy.locale) : copy.none}
        </span>
      </div>
    </div>
  );
}

export function AuditMetrics({
  summary,
  copy,
  theme,
}: {
  summary: ProductAuditSummary;
  copy: AuditLogCopy;
  theme: Theme;
}) {
  const metrics: AuditMetric[] = [
    { label: copy.totalEvents, value: summary.totalEvents ?? 0, icon: 'activity' },
    { label: copy.criticalEvents, value: summary.criticalEvents ?? 0, icon: 'warning', tone: 'critical' },
    { label: copy.failedEvents, value: summary.failedEvents ?? 0, icon: 'failed', tone: 'warning' },
    { label: copy.uniqueActors, value: summary.uniqueActors ?? 0, icon: 'userCog' },
  ];
  if (summary.changesThisWeek != null) {
    metrics.push({ label: copy.changesThisWeek, value: summary.changesThisWeek, icon: 'calendar' });
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
      {metrics.map(metric => (
        <MetricTile key={metric.label} {...metric} theme={theme} />
      ))}
    </div>
  );
}

function MetricTile({ label, value, icon, tone, theme }: AuditMetric & { theme: Theme }) {
  const workspace = getWorkspaceStyles(theme);
  const toneClass = tone ? METRIC_TONES[tone][theme] : workspace.textPrimary;

  return (
    <div className={`flex min-h-[72px] items-center gap-3 rounded-[16px] border px-3.5 py-3 ${workspace.surfaceSoft}`}>
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${workspace.badge}`}>
        <AuditIcon name={icon} className="h-4 w-4" />
      </div>
      <div className="min-w-0">
        <div className={`truncate text-[11px] font-semibold uppercase tracking-[0.12em] ${workspace.textMuted}`}>
          {label}
        </div>
        <div className={`mt-1 text-lg font-semibold ${toneClass}`}>{value}</div>
      </div>
    </div>
  );
}
