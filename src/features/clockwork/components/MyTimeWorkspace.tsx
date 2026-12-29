import React from 'react';
import clsx from 'clsx';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ClockworkFormData } from '../formTypes';
import type { FormatDate, PeriodTotals, RunningTimerState, Task, ThemeMode, TimeEntry, WorkCategory } from '../types';
import type { ClockworkDayGroup } from '../utils/model';
import { DAILY_TARGET_HOURS, eachDay, formatClock, hoursByDay, percent, targetHoursFor } from '../utils/workload';
import { CategoryTotals } from './CategoryTotals';
import { ClockworkMetricStrip, EmptyState } from './ClockworkShared';
import { DailyDistribution } from './DailyDistribution';
import { RunningTimerBanner } from './RunningTimerBanner';
import { WorklogRow } from './WorklogRow';

export function MyTimeWorkspace({
  theme,
  loading,
  entries,
  previousTotals = null,
  dailyGroups,
  worklogLimit,
  onShowMore,
  rangeLabel,
  runningTimer,
  timerNow,
  todayHours,
  selectedPeriodHours,
  billableHours,
  todayInRange = true,
  startDate,
  endDate,
  tasks,
  canEdit,
  formatDate,
  getCategoryLabel,
  openTask,
  openNewForm,
  stopTimer,
  openEditForm,
  setDetailEntry,
  duplicateEntry,
  removeEntry,
}: {
  theme: ThemeMode;
  loading: boolean;
  entries: TimeEntry[];
  previousTotals?: PeriodTotals | null;
  dailyGroups: ClockworkDayGroup[];
  worklogLimit: number;
  onShowMore: () => void;
  rangeLabel: string;
  runningTimer: RunningTimerState | null;
  timerNow: number;
  todayHours: number;
  selectedPeriodHours: number;
  billableHours: number;
  todayInRange?: boolean;
  startDate: Date;
  endDate: Date;
  tasks: Map<number, Task>;
  canEdit: (entry?: TimeEntry | null) => boolean;
  formatDate: FormatDate;
  getCategoryLabel: (category: WorkCategory) => string;
  openTask: (taskId?: number) => void;
  openNewForm: (seed?: Partial<ClockworkFormData>) => void;
  stopTimer: () => void;
  openEditForm: (entry: TimeEntry) => void;
  setDetailEntry: (entry: TimeEntry) => void;
  duplicateEntry: (entry: TimeEntry) => void;
  removeEntry: (entry: TimeEntry) => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const { t, locale } = useI18n();
  const periodTarget = targetHoursFor(startDate, endDate);
  const days = React.useMemo(() => hoursByDay(entries, eachDay(startDate, endDate)), [entries, startDate, endDate]);
  const workedDays = days.filter(day => day.hours > 0).length;
  const nonBillableHours = Math.max(0, selectedPeriodHours - billableHours);
  const share = (hours: number, whole: number) => t('clockworkRedesign.pct', { value: percent(hours, whole) });
  const billableHint = () => {
    if (billableHours <= 0 || selectedPeriodHours <= 0) return t('clockwork.ui.noBillableTime');
    if (!previousTotals || previousTotals.hours <= 0)
      return t('clockworkWave.billableShare', { percent: percent(billableHours, selectedPeriodHours) });
    return t('clockworkRedesign.billableVsPrevious', {
      percent: share(billableHours, selectedPeriodHours),
      previous: share(previousTotals.billableHours, previousTotals.hours),
    });
  };

  return (
    <div className="mt-3 space-y-3">
      <ClockworkMetricStrip
        theme={theme}
        items={[
          {
            label: t('clockwork.ui.selectedPeriod'),
            value: formatClock(selectedPeriodHours),
            hint:
              periodTarget > 0
                ? t('clockworkRedesign.targetShare', {
                    target: formatClock(periodTarget),
                    percent: percent(selectedPeriodHours, periodTarget),
                  })
                : rangeLabel,
            footnote: previousTotals
              ? t('clockworkRedesign.previousPeriod', { hours: formatClock(previousTotals.hours) })
              : undefined,
          },
          // Today only counts loaded worklogs, so say so when today is outside the chosen dates.
          {
            label: t('clockwork.ui.today'),
            value: formatClock(todayHours),
            hint: todayInRange
              ? t('clockworkRedesign.dailyTarget', { target: formatClock(DAILY_TARGET_HOURS) })
              : t('clockworkWave.outsideRange'),
          },
          {
            label: t('clockwork.ui.billable'),
            value: formatClock(billableHours),
            hint: billableHint(),
            tone: billableHours > 0 ? 'success' : 'neutral',
          },
          {
            label: t('clockwork.ui.nonBillable'),
            value: formatClock(nonBillableHours),
            hint: selectedPeriodHours > 0 ? share(nonBillableHours, selectedPeriodHours) : undefined,
          },
          {
            label: t('clockworkRedesign.dailyAverage'),
            value: formatClock(workedDays > 0 ? selectedPeriodHours / workedDays : 0),
            hint: t('clockworkRedesign.workedDays', { count: workedDays }),
          },
        ]}
      />

      {runningTimer ? (
        <RunningTimerBanner theme={theme} timer={runningTimer} now={timerNow} onStop={stopTimer} />
      ) : null}

      <div className="cw-mytime-grid">
        <section className={clsx('cw-panel overflow-visible rounded-md border', workspace.surface)}>
          <div className={clsx('flex items-center justify-between border-b px-3 py-2.5', workspace.border)}>
            <div>
              <h2 className={clsx('text-sm font-semibold', workspace.textPrimary)}>
                {t('clockwork.ui.worklogActivity')}
              </h2>
              <p role="status" className={clsx('text-xs', workspace.textSecondary)}>
                {loading
                  ? t('clockwork.ui.refreshingRecords')
                  : t('clockworkWave.results', { count: entries.length.toLocaleString(locale) })}
              </p>
            </div>
          </div>
          {dailyGroups.length > 0 ? (
            <div className="divide-y divide-transparent">
              {dailyGroups.map(group => (
                <section key={group.date}>
                  <div className="clockwork-day-heading">
                    <h3>{formatDate(group.date, { weekday: 'short', month: 'short', day: 'numeric' })}</h3>
                    <p className={clsx('text-xs font-semibold tabular-nums', workspace.textPrimary)}>
                      {formatClock(group.totalHours)}
                    </p>
                  </div>
                  <div>
                    {group.entries.map(entry => (
                      <WorklogRow
                        key={entry.id}
                        theme={theme}
                        entry={entry}
                        task={entry.taskId ? tasks.get(entry.taskId) : undefined}
                        categoryLabel={getCategoryLabel(entry.category)}
                        canEdit={canEdit(entry)}
                        onOpen={() => setDetailEntry(entry)}
                        onEdit={() => openEditForm(entry)}
                        onDelete={() => removeEntry(entry)}
                        onOpenTask={() => openTask(entry.taskId)}
                        onContinue={() => openNewForm({ task: entry.task, category: entry.category })}
                        onDuplicate={() => duplicateEntry(entry)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : loading ? null : (
            <EmptyState
              theme={theme}
              title={t('clockwork.ui.noWorklogsFound')}
              description={t('clockwork.ui.adjustFiltersOrLog')}
              action={
                <WorkspaceButton theme={theme} variant="primary" size="small" onClick={() => openNewForm()}>
                  {t('clockwork.ui.logTime')}
                </WorkspaceButton>
              }
            />
          )}
          {entries.length > worklogLimit && (
            <div className="clockwork-show-more">
              <WorkspaceButton theme={theme} onClick={onShowMore}>
                {t('clockworkWave.showMore', { visible: worklogLimit, total: entries.length })}
              </WorkspaceButton>
            </div>
          )}
        </section>
        <aside className="cw-mytime-aside">
          <DailyDistribution days={days} formatDate={formatDate} />
          <CategoryTotals entries={entries} totalHours={selectedPeriodHours} getCategoryLabel={getCategoryLabel} />
        </aside>
      </div>
    </div>
  );
}
