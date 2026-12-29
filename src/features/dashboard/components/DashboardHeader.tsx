import type { ReactNode } from 'react';
import InsightsOutlinedIcon from '@/components/icons/material/InsightsOutlined';
import RefreshOutlinedIcon from '@/components/icons/material/RefreshOutlined';
import ShieldOutlinedIcon from '@/components/icons/material/ShieldOutlined';
import { getT } from '@/i18n';
import type { DashboardPeriod } from '../types';
import type { DashboardCopy } from '../utils/dashboardCopy';
import { DashboardCreateMenu, type DashboardCreateAction } from './DashboardCreateMenu';
import { PeriodSegment } from './PeriodSegment';
import { softTone, type ThemeMode } from './toneClasses';

type DashboardHeaderProps = {
  theme: ThemeMode;
  locale: 'tr' | 'en';
  copy: DashboardCopy;
  /** Name of the role in `dashboardEnterprise.role`. */
  roleKey: string;
  headerInfo?: ReactNode;
  departmentSelector?: ReactNode;
  /** One line from live data; the general description is the fallback. */
  statusLine: string;
  /** Id of the hidden note about the selected period; left out when no widget depends on it. */
  rangeHintId?: string;
  updatedLabel: string;
  period: DashboardPeriod;
  onPeriodChange: (period: DashboardPeriod) => void;
  editing: boolean;
  saving: boolean;
  refreshing: boolean;
  onRefresh: () => void;
  createActions: DashboardCreateAction[];
  canCustomize: boolean;
  onCustomize: () => void;
};

export function DashboardHeader({
  theme,
  locale,
  copy,
  roleKey,
  headerInfo,
  departmentSelector,
  statusLine,
  rangeHintId,
  updatedLabel,
  period,
  onPeriodChange,
  editing,
  saving,
  refreshing,
  onRefresh,
  createActions,
  canCustomize,
  onCustomize,
}: DashboardHeaderProps) {
  const t = getT(locale);
  const roleName = t(`dashboardEnterprise.role.${roleKey}`);
  return (
    <header className="dashboard-page-head">
      <div className="dashboard-page-intro min-w-0">
        <div className="flex items-center gap-2">
          <h1 className="tr-page-title de-dashboard-primary">{copy.greeting}</h1>
          {headerInfo}
        </div>
        <div className="dashboard-context-chips">
          {departmentSelector}
          <span className="de-role-chip" title={t('dashboardEnterprise.role.label', { role: roleName })}>
            <ShieldOutlinedIcon aria-hidden="true" />
            {roleName}
          </span>
        </div>
        <p className="dashboard-status-line mt-1 text-sm de-dashboard-muted" aria-live="polite">
          {statusLine || copy.subtitle}
        </p>
        {rangeHintId && (
          <p id={rangeHintId} className="sr-only">
            {t('dashboardEnterprise.snapshotRangeHint')}
          </p>
        )}
      </div>
      <div className="dashboard-toolbar flex flex-wrap items-center gap-2">
        <div className="dashboard-toolbar-context">
          <PeriodSegment locale={locale} value={period} disabled={editing || saving} onChange={onPeriodChange} />
        </div>
        <div className="dashboard-toolbar-actions">
          {updatedLabel && (
            <span className="dashboard-updated" role="status">
              {updatedLabel}
            </span>
          )}
          <button
            type="button"
            onClick={onRefresh}
            disabled={refreshing || saving}
            aria-label={copy.refresh}
            title={copy.refresh}
            className={`dashboard-refresh inline-flex h-9 w-9 items-center justify-center rounded-lg border disabled:opacity-60 ${softTone(theme, 'slate')}`}
          >
            <RefreshOutlinedIcon className={refreshing ? 'text-[16px] motion-safe:animate-spin' : 'text-[16px]'} />
          </button>
          {!editing && <DashboardCreateMenu label={t('dashboardEnterprise.createMenu')} actions={createActions} />}
          {!editing && canCustomize ? (
            <button
              type="button"
              onClick={onCustomize}
              className={`dashboard-customize-button inline-flex h-9 items-center gap-2 rounded-lg border px-3 text-xs font-semibold ${softTone(theme, 'slate')}`}
              aria-label={copy.customize}
              title={copy.customize}
            >
              <InsightsOutlinedIcon className="text-[16px]" />
              <span className="dashboard-customize-label">{copy.customize}</span>
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
