import React from 'react';
import clsx from 'clsx';
import UserAvatar from '@/components/ui/UserAvatar';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { TableSort } from '../hooks/useTableSort';
import type { ThemeMode, WorkCategory } from '../types';
import { CLOCKWORK_CATEGORIES } from '../utils/presentation';
import {
  formatDelta,
  isUnderused,
  LOW_UTILIZATION,
  OPTIONAL_COLUMNS,
  type OptionalColumn,
  type TeamMember,
  type TeamSortKey,
} from '../utils/teamTable';
import { formatClock, percent } from '../utils/workload';
import { EmptyState } from './ClockworkShared';
import { GroupToggle, SortableHeader } from './TableControls';

type RowContext = {
  theme: ThemeMode;
  show: (column: OptionalColumn) => boolean;
  capacity: number;
  deltaOf: (member: TeamMember) => number;
  roleOf: (member: TeamMember) => string;
  /** Role in the product team; empty for people who are not in it. */
  teamRoleOf: (member: TeamMember) => string;
  categoryName: (category: WorkCategory) => string;
};

export function TeamMembersTable({
  rows,
  groups,
  sort,
  onSort,
  ...context
}: RowContext & {
  rows: TeamMember[];
  groups: {
    rows: Array<[string, TeamMember[]]>;
    isOpen: (name: string) => boolean;
    toggle: (name: string) => void;
  } | null;
  sort: TableSort<TeamSortKey>;
  onSort: (key: TeamSortKey) => void;
}) {
  const { t } = useI18n();
  const { show } = context;
  const sortable = (column: TeamSortKey, label: string, className?: string) => (
    <SortableHeader column={column} label={label} className={className} sort={sort} onSort={onSort} />
  );
  const memberRow = (member: TeamMember) => (
    <MemberRow key={member.developerId ?? member.developer} member={member} {...context} />
  );

  return (
    <div
      className="clockwork-insights-scroll"
      role="region"
      aria-label={t('clockwork.ui.teamMemberBreakdown')}
      tabIndex={0}
    >
      <table className="cw-table cw-members-table">
        <thead>
          <tr>
            {sortable('name', t('clockwork.ui.member'))}
            {show('role') ? <th scope="col">{t('clockworkRedesign.role')}</th> : null}
            {sortable('hours', t('clockwork.ui.total'), 'cw-num')}
            {show('delta') ? sortable('delta', t('clockworkRedesign.column.delta'), 'cw-num') : null}
            {show('capacity') ? sortable('utilization', t('clockworkRedesign.capacity')) : null}
            {show('billable') ? sortable('billable', t('clockworkRedesign.billableRate'), 'cw-num') : null}
            {show('worklogs') ? (
              <th scope="col" className="cw-num">
                {t('clockworkWave.worklogsColumn')}
              </th>
            ) : null}
            {show('mix') ? <th scope="col">{t('clockworkRedesign.categoryMix')}</th> : null}
            {show('top') ? <th scope="col">{t('clockworkRedesign.mostTime')}</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={2 + OPTIONAL_COLUMNS.filter(show).length}>
                <EmptyState
                  theme={context.theme}
                  title={t('clockwork.ui.noMemberData')}
                  description={t('clockwork.ui.noMatchingRecords')}
                  compact
                />
              </td>
            </tr>
          ) : groups ? (
            groups.rows.map(([name, members]) => (
              <React.Fragment key={name}>
                <GroupRow
                  name={name}
                  members={members}
                  open={groups.isOpen(name)}
                  onToggle={() => groups.toggle(name)}
                  {...context}
                />
                {groups.isOpen(name) ? members.map(memberRow) : null}
              </React.Fragment>
            ))
          ) : (
            rows.map(memberRow)
          )}
        </tbody>
      </table>
    </div>
  );
}

function GroupRow({
  name,
  members,
  open,
  onToggle,
  show,
  capacity,
  deltaOf,
}: RowContext & { name: string; members: TeamMember[]; open: boolean; onToggle: () => void }) {
  const { t } = useI18n();
  const sum = (valueOf: (member: TeamMember) => number) =>
    members.reduce((total, member) => total + valueOf(member), 0);
  const hours = sum(member => member.hours);
  const lowCount = members.filter(member => isUnderused(member, capacity)).length;
  const trailingColumns = [show('mix'), show('top')].filter(Boolean).length;
  return (
    <tr className="cw-group-row">
      <th scope="rowgroup">
        <GroupToggle name={name} peopleCount={members.length} open={open} onToggle={onToggle} />
      </th>
      <td className="cw-num cw-strong">{formatClock(hours)}</td>
      {show('delta') ? <td className="cw-num cw-group-cell">{formatDelta(sum(deltaOf))}</td> : null}
      {show('capacity') ? (
        <td className="cw-group-cell">
          {t('clockworkRedesign.pct', { value: percent(hours, capacity * members.length) })}
        </td>
      ) : null}
      {show('billable') ? (
        <td className="cw-num cw-group-cell">
          {t('clockworkRedesign.pct', {
            value: percent(
              sum(member => member.billableHours),
              hours,
            ),
          })}
        </td>
      ) : null}
      {show('worklogs') ? <td className="cw-num cw-group-cell">{sum(member => member.worklogCount)}</td> : null}
      {trailingColumns > 0 ? (
        <td colSpan={trailingColumns} className="cw-group-flag">
          {lowCount > 0 ? t('clockworkRedesign.lowCapacityFlag', { count: lowCount, percent: LOW_UTILIZATION }) : null}
        </td>
      ) : null}
    </tr>
  );
}

function MemberRow({
  member,
  theme,
  show,
  capacity,
  deltaOf,
  roleOf,
  teamRoleOf,
  categoryName,
}: RowContext & { member: TeamMember }) {
  const workspace = getWorkspaceStyles(theme);
  const { t } = useI18n();
  const utilization = percent(member.hours, capacity);
  const delta = deltaOf(member);
  const teamRole = teamRoleOf(member);
  const topProject = member.projects[0];
  return (
    <tr className="cw-ts-row">
      <th scope="row">
        <span className="flex items-center gap-2">
          <UserAvatar displayName={member.developer} size="xs" isDark={theme === 'dark'} />
          <span className="min-w-0">
            <span className={clsx('block truncate text-sm font-semibold', workspace.textPrimary)}>
              {member.developer}
            </span>
            {teamRole ? (
              <span className={clsx('block truncate text-xs font-normal', workspace.textSecondary)}>{teamRole}</span>
            ) : null}
          </span>
        </span>
      </th>
      {show('role') ? <td>{roleOf(member)}</td> : null}
      <td className="cw-num cw-strong">{formatClock(member.hours)}</td>
      {show('delta') ? (
        <td className="cw-num cw-delta" data-trend={delta > 0 ? 'up' : delta < 0 ? 'down' : undefined}>
          {formatDelta(delta)}
        </td>
      ) : null}
      {show('capacity') ? (
        <td>
          <span className="cw-capacity" data-low={utilization < LOW_UTILIZATION || undefined}>
            <span aria-hidden="true" className="cw-progress cw-progress-inline">
              <span style={{ width: `${Math.min(100, utilization)}%` }} />
            </span>
            <span className="cw-capacity-text">{t('clockworkRedesign.pct', { value: utilization })}</span>
          </span>
        </td>
      ) : null}
      {show('billable') ? (
        <td className="cw-num">{t('clockworkRedesign.pct', { value: percent(member.billableHours, member.hours) })}</td>
      ) : null}
      {show('worklogs') ? <td className="cw-num">{member.worklogCount}</td> : null}
      {show('mix') ? (
        <td>
          <CategoryMix member={member} categoryName={categoryName} />
        </td>
      ) : null}
      {show('top') ? (
        <td className="cw-nowrap">
          {topProject ? (
            <>
              {topProject.project} <span className="cw-muted">{formatClock(topProject.hours)}</span>
            </>
          ) : (
            '—'
          )}
        </td>
      ) : null}
    </tr>
  );
}

function CategoryMix({
  member,
  categoryName,
}: {
  member: TeamMember;
  categoryName: (category: WorkCategory) => string;
}) {
  const inLegendOrder = [...member.categories].sort(
    (a, b) => CLOCKWORK_CATEGORIES.indexOf(a.category) - CLOCKWORK_CATEGORIES.indexOf(b.category),
  );
  return (
    <span
      className="cw-mix"
      role="img"
      aria-label={member.categories.map(item => `${categoryName(item.category)} ${formatClock(item.hours)}`).join(', ')}
    >
      {inLegendOrder.map(item => (
        <span
          key={item.category}
          data-category={item.category}
          style={{ flexBasis: `${percent(item.hours, member.hours)}%` }}
        />
      ))}
    </span>
  );
}
