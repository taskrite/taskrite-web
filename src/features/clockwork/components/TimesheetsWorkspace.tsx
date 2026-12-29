import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useOpenGroups } from '../hooks/useOpenGroups';
import { useTableSort } from '../hooks/useTableSort';
import type { FormatDate, ThemeMode, WorkCategory } from '../types';
import type { ClockworkTimesheetRow, ClockworkTimesheetSelection } from '../utils/model';
import { GROUP_THRESHOLD, groupRows, tablePage } from '../utils/tablePage';
import { DAILY_TARGET_HOURS, formatClock, isWorkday, percent } from '../utils/workload';
import { ClockworkMetricStrip } from './ClockworkShared';
import { GroupingSwitch, Pager } from './TableControls';
import { missingDaysOf, TimesheetTable, type TimesheetSortKey } from './TimesheetTable';

export function TimesheetsWorkspace({
  theme,
  rows,
  weekDays,
  todayKey,
  totalHours,
  billableHours,
  formatDate,
  setSelectedCell,
  selectedCell,
  hiddenRoleWorklogs = 0,
}: {
  theme: ThemeMode;
  locale: string;
  rows: ClockworkTimesheetRow[];
  weekDays: Date[];
  todayKey: string;
  totalHours: number;
  billableHours: number;
  getCategoryLabel?: (category: WorkCategory) => string;
  formatDate: FormatDate;
  currentUserId?: number;
  setSelectedCell: (cell: ClockworkTimesheetSelection) => void;
  selectedCell?: ClockworkTimesheetSelection | null;
  /** Worklogs this week by people whose role is left out of timesheets (CTO / other). */
  hiddenRoleWorklogs?: number;
}) {
  const { t } = useI18n();
  const [grouped, setGrouped] = React.useState(() => rows.length > GROUP_THRESHOLD);
  const [missingOnly, setMissingOnly] = React.useState(false);
  const [requestedPage, setPage] = React.useState(0);
  const { sort, sortBy } = useTableSort<TimesheetSortKey>('total', () => setPage(0));

  const visible = React.useMemo(
    () =>
      rows
        .filter(row => !missingOnly || missingDaysOf(row, todayKey) > 0)
        .sort((a, b) =>
          sort.key === 'name'
            ? a.developer.localeCompare(b.developer) * sort.dir
            : (a.totalHours - b.totalHours) * sort.dir || a.developer.localeCompare(b.developer),
        ),
    [missingOnly, rows, sort, todayKey],
  );
  const groups = groupRows(visible, row => row.roleName?.trim() || t('clockworkRedesign.noRole'));
  const openGroups = useOpenGroups(groups.map(([name]) => name));
  const page = tablePage(visible, requestedPage);

  const capacityHours = weekDays.filter(isWorkday).length * DAILY_TARGET_HOURS;
  const teamCapacity = capacityHours * rows.length;
  const missingPerPerson = rows.map(row => missingDaysOf(row, todayKey)).filter(days => days > 0);
  const missingCount = missingPerPerson.reduce((sum, days) => sum + days, 0);

  return (
    <div className="mt-3 space-y-3">
      <ClockworkMetricStrip
        theme={theme}
        items={[
          {
            label: t('clockwork.ui.totalRecorded'),
            value: formatClock(totalHours),
            hint: t('clockworkRedesign.worklogCount', {
              count: rows.reduce((sum, row) => sum + row.entries.length, 0),
            }),
          },
          {
            label: t('clockwork.ui.billable'),
            value: formatClock(billableHours),
            hint:
              totalHours > 0
                ? t('clockworkRedesign.rate', { percent: percent(billableHours, totalHours) })
                : t('clockwork.ui.noBillableTime'),
            tone: billableHours > 0 ? 'success' : 'neutral',
          },
          {
            label: t('clockworkRedesign.capacityUse'),
            value: t('clockworkRedesign.pct', { value: percent(totalHours, teamCapacity) }),
            hint: t('clockworkRedesign.capacityOf', { hours: formatClock(teamCapacity) }),
          },
          {
            label: t('clockworkRedesign.missingEntries'),
            value: t('clockworkRedesign.days', { count: missingCount }),
            hint: t('clockworkRedesign.missingPeople', { count: missingPerPerson.length }),
            tone: missingCount > 0 ? 'warning' : 'neutral',
          },
        ]}
      />
      {hiddenRoleWorklogs > 0 ? (
        <p role="note" className="clockwork-timesheet-note">
          {t('clockworkWave.hiddenRoleWorklogs', { count: hiddenRoleWorklogs })}
        </p>
      ) : null}
      <section className="cw-panel cw-ts-panel">
        <div className="cw-panel-toolbar">
          <GroupingSwitch
            grouped={grouped}
            onChange={next => {
              setGrouped(next);
              if (!next) setPage(0);
            }}
          />
          <button
            type="button"
            className="cw-toggle"
            data-tone="warning"
            aria-pressed={missingOnly}
            onClick={() => {
              setMissingOnly(value => !value);
              setPage(0);
            }}
          >
            <span aria-hidden="true" className="cw-swatch" data-state="missing" />
            {t('clockworkRedesign.missingOnly')}
            <strong>{missingPerPerson.length}</strong>
          </button>
          {grouped && groups.length > 1 ? (
            <span className="cw-toolbar-end">
              <button type="button" className="cw-link-btn" onClick={openGroups.expandAll}>
                {t('clockworkRedesign.expandAll')}
              </button>
              <button type="button" className="cw-link-btn" onClick={openGroups.collapseAll}>
                {t('clockworkRedesign.collapseAll')}
              </button>
            </span>
          ) : null}
        </div>
        <TimesheetTable
          theme={theme}
          todayKey={todayKey}
          capacityHours={capacityHours}
          formatDate={formatDate}
          selectedCell={selectedCell}
          onSelectCell={setSelectedCell}
          weekDays={weekDays}
          visible={visible}
          pageRows={page.rows}
          groups={grouped ? { rows: groups, ...openGroups } : null}
          missingOnly={missingOnly}
          sort={sort}
          onSort={sortBy}
        />
        <div className="cw-panel-footer">
          <span className="cw-legend">
            <span aria-hidden="true" className="cw-swatch" data-state="logged" />
            {t('clockworkRedesign.legendLogged')}
          </span>
          <span className="cw-legend">
            <span aria-hidden="true" className="cw-swatch" data-state="missing" />
            {t('clockworkRedesign.legendMissing')}
          </span>
          <span className="cw-panel-footer-end">
            {grouped
              ? t('clockworkRedesign.groupSummary', { people: visible.length, groups: groups.length })
              : t('clockworkRedesign.pageInfo', { from: page.from, to: page.to, total: visible.length })}
          </span>
          {!grouped && page.pageCount > 1 ? (
            <Pager page={page.page} pageCount={page.pageCount} onPage={setPage} />
          ) : null}
        </div>
      </section>
    </div>
  );
}
