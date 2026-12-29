import React from 'react';
import clsx from 'clsx';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useOpenGroups } from '../hooks/useOpenGroups';
import type { TableSort } from '../hooks/useTableSort';
import type { FormatDate, ThemeMode } from '../types';
import { formatPickerDate } from '../utils/dateTime';
import type { ClockworkTimesheetRow, ClockworkTimesheetSelection } from '../utils/model';
import { formatClock, isMissingDay, isWorkday, percent } from '../utils/workload';
import { EmptyState } from './ClockworkShared';
import { GroupToggle, SortableHeader } from './TableControls';

/** Below this share of the week's capacity the bar is marked as low. */
const LOW_UTILIZATION = 50;

export type TimesheetSortKey = 'name' | 'total';
export type TimesheetGroups = { rows: Array<[string, ClockworkTimesheetRow[]]> } & ReturnType<typeof useOpenGroups>;

type RowContext = {
  theme: ThemeMode;
  todayKey: string;
  /** Working hours of the week for one person. */
  capacityHours: number;
  formatDate: FormatDate;
  selectedCell?: ClockworkTimesheetSelection | null;
  onSelectCell: (cell: ClockworkTimesheetSelection) => void;
};

const sumTotals = (rows: ClockworkTimesheetRow[]) => rows.reduce((sum, row) => sum + row.totalHours, 0);
const sumDay = (rows: ClockworkTimesheetRow[], date: string) =>
  rows.reduce((sum, row) => sum + (row.cells.find(cell => cell.date === date)?.hours ?? 0), 0);
const hoursOrDash = (hours: number) => (hours > 0 ? formatClock(hours) : '—');

export const missingDaysOf = (row: ClockworkTimesheetRow, todayKey: string) =>
  row.cells.filter(cell => isMissingDay(cell.date, cell.hours, todayKey)).length;

/** People by day for one week, with a total per person, group and day. */
export function TimesheetTable({
  weekDays,
  visible,
  pageRows,
  groups,
  missingOnly,
  sort,
  onSort,
  ...context
}: RowContext & {
  weekDays: Date[];
  /** Everyone after filtering: the daily totals count people on other pages and in closed groups too. */
  visible: ClockworkTimesheetRow[];
  /** Shown when the rows are not grouped. */
  pageRows: ClockworkTimesheetRow[];
  groups: TimesheetGroups | null;
  missingOnly: boolean;
  sort: TableSort<TimesheetSortKey>;
  onSort: (key: TimesheetSortKey) => void;
}) {
  const { t } = useI18n();
  const { theme, todayKey, formatDate, capacityHours } = context;
  const dayKeys = weekDays.map(formatPickerDate);
  const memberRow = (row: ClockworkTimesheetRow) => <MemberRow key={row.key} row={row} {...context} />;

  return (
    <div
      className="clockwork-timesheet-scroll max-w-full overflow-auto"
      role="region"
      tabIndex={0}
      aria-label={t('clockwork.ui.weeklyTimesheet')}
    >
      <table className="clockwork-timesheet-table cw-table">
        <thead className="sticky top-0 z-20">
          <tr>
            <SortableHeader
              column="name"
              label={t('clockwork.ui.developer')}
              className="clockwork-member-col clockwork-member-heading"
              sort={sort}
              onSort={onSort}
            />
            {weekDays.map((day, index) => (
              <th
                key={dayKeys[index]}
                scope="col"
                aria-current={dayKeys[index] === todayKey ? 'date' : undefined}
                className="clockwork-table-day cw-ts-day"
              >
                <span className="block">{formatDate(day, { weekday: 'short' })}</span>
                <span className="block cw-ts-day-date">{formatDate(day, { month: 'short', day: 'numeric' })}</span>
              </th>
            ))}
            <SortableHeader
              column="total"
              label={t('clockwork.ui.total')}
              className="cw-ts-total-head"
              sort={sort}
              onSort={onSort}
            />
            <th scope="col" className="cw-ts-capacity-head">
              {t('clockworkRedesign.capacity')}
            </th>
          </tr>
        </thead>
        <tbody>
          {visible.length === 0 ? (
            <tr>
              <td colSpan={weekDays.length + 3}>
                <EmptyState
                  theme={theme}
                  title={t('clockwork.ui.noTimesheetRows')}
                  description={missingOnly ? t('clockworkRedesign.noMissing') : t('clockwork.ui.noTimesheetMembers')}
                />
              </td>
            </tr>
          ) : groups ? (
            groups.rows.map(([name, members]) => (
              <React.Fragment key={name}>
                <GroupRow
                  name={name}
                  members={members}
                  dayKeys={dayKeys}
                  todayKey={todayKey}
                  capacityHours={capacityHours}
                  open={groups.isOpen(name)}
                  onToggle={() => groups.toggle(name)}
                />
                {groups.isOpen(name) ? members.map(memberRow) : null}
              </React.Fragment>
            ))
          ) : (
            pageRows.map(memberRow)
          )}
        </tbody>
        <tfoot className="clockwork-timesheet-total">
          <tr>
            <th scope="row" className="clockwork-member-col clockwork-member-heading">
              {t('clockwork.ui.dailyTotal')}{' '}
              {missingOnly ? (
                <span className="cw-muted">· {t('clockworkRedesign.filteredPeople', { count: visible.length })}</span>
              ) : null}
            </th>
            {dayKeys.map(date => (
              <td key={date} className="cw-ts-foot">
                {hoursOrDash(sumDay(visible, date))}
              </td>
            ))}
            <td className="cw-ts-total">{formatClock(sumTotals(visible))}</td>
            <td className="cw-ts-foot cw-ts-capacity">
              <CapacityShare hours={sumTotals(visible)} capacity={capacityHours * visible.length} />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function CapacityShare({ hours, capacity }: { hours: number; capacity: number }) {
  const { t } = useI18n();
  return (
    <>
      {t('clockworkRedesign.pct', { value: percent(hours, capacity) })} / {formatClock(capacity)}
    </>
  );
}

function GroupRow({
  name,
  members,
  dayKeys,
  todayKey,
  capacityHours,
  open,
  onToggle,
}: {
  name: string;
  members: ClockworkTimesheetRow[];
  dayKeys: string[];
  todayKey: string;
  capacityHours: number;
  open: boolean;
  onToggle: () => void;
}) {
  const { t } = useI18n();
  const missing = members.filter(row => missingDaysOf(row, todayKey) > 0).length;
  const total = sumTotals(members);
  return (
    <tr className="cw-group-row">
      <th scope="rowgroup" className="clockwork-member-col">
        <GroupToggle name={name} peopleCount={members.length} open={open} onToggle={onToggle}>
          {missing > 0 ? (
            <span className="cw-warning-text">· {t('clockworkRedesign.groupMissing', { count: missing })}</span>
          ) : null}
        </GroupToggle>
      </th>
      {dayKeys.map(date => (
        <td key={date} className="cw-group-cell">
          {hoursOrDash(sumDay(members, date))}
        </td>
      ))}
      <td className="cw-ts-total">{formatClock(total)}</td>
      <td className="cw-group-cell cw-ts-capacity">
        <CapacityShare hours={total} capacity={capacityHours * members.length} />
      </td>
    </tr>
  );
}

function MemberRow({
  row,
  theme,
  todayKey,
  capacityHours,
  formatDate,
  selectedCell,
  onSelectCell,
}: RowContext & { row: ClockworkTimesheetRow }) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  const utilization = percent(row.totalHours, capacityHours);
  const isSelectedPerson = selectedCell?.developer === row.developer && selectedCell.developerId === row.developerId;

  return (
    <tr className="cw-ts-row">
      <th scope="row" className="clockwork-member-col">
        <div className="flex items-center gap-2">
          <UserAvatar displayName={row.developer} profileImageUrl={row.avatarUrl} size="sm" isDark={theme === 'dark'} />
          <div className="min-w-0">
            <p className={clsx('truncate text-sm font-semibold', workspace.textPrimary)} title={row.developer}>
              {row.developer}
            </p>
            {row.roleName && <p className={clsx('truncate text-xs', workspace.textSecondary)}>{row.roleName}</p>}
          </div>
        </div>
      </th>
      {row.cells.map(({ date, hours, entries }) => {
        const missing = isMissingDay(date, hours, todayKey);
        const emptyText = missing ? t('clockworkRedesign.missingCell') : t('clockwork.ui.noWorklogsCell');
        return (
          <td
            key={date}
            className="cw-ts-cell"
            data-today={date === todayKey || undefined}
            data-weekend={!isWorkday(new Date(`${date}T12:00:00`)) || undefined}
          >
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => onSelectCell({ developer: row.developer, developerId: row.developerId, date, entries })}
              aria-label={`${row.developer} · ${formatDate(date)} · ${hours > 0 ? formatClock(hours) : emptyText}`}
              className="cw-ts-cell-btn"
              data-state={hours > 0 ? 'logged' : missing ? 'missing' : 'empty'}
              data-selected={(isSelectedPerson && selectedCell?.date === date) || undefined}
            >
              {hoursOrDash(hours)}
            </button>
          </td>
        );
      })}
      <td className="cw-ts-total">{formatClock(row.totalHours)}</td>
      <td className="cw-ts-capacity">
        <span className="cw-capacity" data-low={utilization < LOW_UTILIZATION || undefined}>
          <span className="cw-capacity-text">
            <CapacityShare hours={row.totalHours} capacity={capacityHours} />
          </span>
          <span aria-hidden="true" className="cw-progress">
            <span style={{ width: `${Math.min(100, utilization)}%` }} />
          </span>
        </span>
      </td>
    </tr>
  );
}
