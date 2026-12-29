import Groups2OutlinedIcon from '@/components/icons/material/Groups2Outlined';
import { getT } from '@/i18n';
import type { DashboardData } from '../types';
import type { DashboardCopy } from '../utils/dashboardCopy';
import { summarizeWorkload, type WorkloadEntry } from '../utils/teamWorkload';
import { chartColors } from './chartTheme';
import { WorkloadChart } from './LazyDashboardCharts';
import type { ThemeMode } from './toneClasses';
import { EmptyBlock, WidgetFrame } from './WidgetFrame';

/** One or two bars say less than the plain numbers. */
const MIN_CHART_ENTRIES = 3;
const PREVIEW_COUNT = 4;
const EXPANDED_COUNT = 12;

type Locale = 'tr' | 'en';
type Totals = { open: number; tasks: number; completed: number };
type Labels = { open: string; created: string; completed: string };

type TeamCapacityWidgetProps = {
  theme: ThemeMode;
  locale: Locale;
  copy: DashboardCopy;
  data: DashboardData | null;
  compact: boolean;
  expanded: boolean;
};

export function TeamCapacityWidget({ theme, locale, copy, data, compact, expanded }: TeamCapacityWidgetProps) {
  const t = getT(locale);
  const workload = summarizeWorkload(data?.teamPerformanceData, t('dashboardEnterprise.workload.unassigned'));
  const entries = workload?.entries.slice(0, expanded ? EXPANDED_COUNT : PREVIEW_COUNT) ?? [];
  const memberCount = workload?.entries.length ?? 0;
  const labels = {
    open: t('dashboardEnterprise.workload.open'),
    created: t('dashboardEnterprise.workload.created'),
    completed: t('dashboardEnterprise.workload.completed'),
  };
  const showTable = compact || entries.length < MIN_CHART_ENTRIES;
  return (
    <WidgetFrame
      theme={theme}
      title={t('dashboardEnterprise.widgets.team-capacity.title')}
      subtitle={entries.length ? t('dashboardEnterprise.workload.period') : undefined}
      icon={<Groups2OutlinedIcon className="text-[17px]" />}
    >
      {!workload || !entries.length ? (
        <EmptyBlock theme={theme}>{workload ? copy.allCaughtUp : copy.capacityUnavailable}</EmptyBlock>
      ) : (
        <>
          {showTable ? (
            <WorkloadTable
              entries={entries}
              totals={workload.totals}
              memberCount={memberCount}
              labels={labels}
              locale={locale}
            />
          ) : (
            <>
              <div className="de-chart-legend">
                <span>
                  <i style={{ background: chartColors.open }} />
                  {labels.open}
                </span>
                <span>
                  <i style={{ background: chartColors.completed }} />
                  {labels.completed}
                </span>
              </div>
              <WorkloadChart entries={entries} theme={theme} labels={labels} />
            </>
          )}
          {entries.length < memberCount && (
            <p className="de-metric-note">
              {t('dashboardEnterprise.workload.more', { count: entries.length, total: memberCount })}
            </p>
          )}
        </>
      )}
    </WidgetFrame>
  );
}

function WorkloadTable({
  entries,
  totals,
  memberCount,
  labels,
  locale,
}: {
  entries: WorkloadEntry[];
  totals: Totals;
  memberCount: number;
  labels: Labels;
  locale: Locale;
}) {
  const t = getT(locale);
  const formatter = new Intl.NumberFormat(locale === 'tr' ? 'tr-TR' : 'en-US');
  return (
    <table className="de-workload-list">
      <thead>
        <tr>
          <th scope="col">
            <span className="sr-only">{t('dashboardEnterprise.workload.assignee')}</span>
          </th>
          <th scope="col">{labels.open}</th>
          <th scope="col">{labels.created}</th>
          <th scope="col">{labels.completed}</th>
        </tr>
      </thead>
      <tbody>
        {entries.map((member, index) => (
          <tr key={index}>
            <th scope="row">{member.name}</th>
            <td>{formatter.format(member.open)}</td>
            <td>{formatter.format(member.tasks)}</td>
            <td>{formatter.format(member.completed)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{t('dashboardEnterprise.workload.groups', { count: memberCount })}</th>
          <td>{formatter.format(totals.open)}</td>
          <td>{formatter.format(totals.tasks)}</td>
          <td>{formatter.format(totals.completed)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
