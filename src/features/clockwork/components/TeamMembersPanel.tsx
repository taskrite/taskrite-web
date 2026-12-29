import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useOpenGroups } from '../hooks/useOpenGroups';
import { useTableSort } from '../hooks/useTableSort';
import type { ThemeMode, WorkCategory } from '../types';
import { memberKey } from '../utils/model';
import { CLOCKWORK_CATEGORIES, type ClockworkUserFilterOption } from '../utils/presentation';
import { GROUP_THRESHOLD, groupRows, tablePage } from '../utils/tablePage';
import {
  isUnderused,
  LOW_UTILIZATION,
  OPTIONAL_COLUMNS,
  selectMembers,
  type OptionalColumn,
  type TeamMember,
  type TeamSortKey,
  type UtilizationFilter,
} from '../utils/teamTable';
import { SearchIcon } from './ClockworkIcons';
import { EmptyState } from './ClockworkShared';
import { ColumnsMenu } from './ColumnsMenu';
import { GroupingSwitch, Pager } from './TableControls';
import { TeamMembersTable } from './TeamMembersTable';

/** Every person with logged time: role from the product team, searchable, sortable, grouped by role or paged. */
export function TeamMembersPanel({
  theme,
  memberTotals,
  members,
  capacity,
  previousMemberHours,
  categoryName,
}: {
  theme: ThemeMode;
  memberTotals: TeamMember[];
  members: ClockworkUserFilterOption[];
  /** Working hours of the period for one person; 0 when unknown. */
  capacity: number;
  previousMemberHours: Map<string, number> | null;
  categoryName: (category: WorkCategory) => string;
}) {
  const { t, locale } = useI18n();
  const [query, setQuery] = React.useState('');
  const [grouped, setGrouped] = React.useState(() => memberTotals.length > GROUP_THRESHOLD);
  const [requestedPage, setPage] = React.useState(0);
  const { sort, sortBy } = useTableSort<TeamSortKey>('hours', () => setPage(0));
  const [utilization, setUtilization] = React.useState<UtilizationFilter>('all');
  const [hiddenColumns, setHiddenColumns] = React.useState<OptionalColumn[]>([]);

  const isAvailable = (column: OptionalColumn) => {
    if (column === 'capacity') return capacity > 0;
    if (column === 'delta') return Boolean(previousMemberHours);
    return column !== 'role' || !grouped;
  };
  const isChosen = (column: OptionalColumn) => !hiddenColumns.includes(column);
  const toggleColumn = (column: OptionalColumn) =>
    setHiddenColumns(current =>
      current.includes(column) ? current.filter(item => item !== column) : [...current, column],
    );

  const teamRoles = React.useMemo(
    () => new Map(members.map(member => [member.userId, member.roleName?.trim() ?? ''])),
    [members],
  );
  const teamRoleOf = React.useCallback(
    (member: TeamMember) => (member.developerId ? teamRoles.get(member.developerId) : '') || '',
    [teamRoles],
  );
  const roleOf = React.useCallback(
    (member: TeamMember) => teamRoleOf(member) || t('clockworkRedesign.noRole'),
    [t, teamRoleOf],
  );
  const deltaOf = React.useCallback(
    (member: TeamMember) =>
      previousMemberHours ? member.hours - (previousMemberHours.get(memberKey(member)) ?? 0) : 0,
    [previousMemberHours],
  );

  const rows = React.useMemo(
    () => selectMembers(memberTotals, { query, utilization, sort, capacity, locale, roleOf, deltaOf }),
    [capacity, deltaOf, locale, memberTotals, query, roleOf, sort, utilization],
  );
  const groups = React.useMemo(() => groupRows(rows, roleOf, locale), [locale, roleOf, rows]);
  const { isOpen, toggle } = useOpenGroups(groups.map(([name]) => name));
  const page = tablePage(rows, requestedPage);
  const lowCount = memberTotals.filter(member => isUnderused(member, capacity)).length;

  return (
    <section className="cw-panel" aria-labelledby="cw-members-title">
      <div className="cw-panel-toolbar">
        <div className="cw-panel-heading">
          <h2 id="cw-members-title" className="cw-panel-title cw-panel-title-inline">
            {t('clockwork.ui.teamMemberBreakdown')}{' '}
            <span className="cw-muted">· {t('clockworkRedesign.people', { count: memberTotals.length })}</span>
          </h2>
          <span className="cw-muted">
            {t('clockwork.ui.loggedTimeNotProductivity')}
            {lowCount > 0 ? (
              <span className="cw-flag-text">
                {' '}
                · {t('clockworkRedesign.lowCapacityFlag', { count: lowCount, percent: LOW_UTILIZATION })}
              </span>
            ) : null}
          </span>
        </div>
        <span className="cw-toolbar-end">
          <label className="cw-search cw-search-small">
            <SearchIcon />
            <input
              type="search"
              aria-label={t('clockworkRedesign.searchMembers')}
              placeholder={t('clockworkRedesign.searchMembers')}
              value={query}
              onChange={event => {
                setQuery(event.target.value);
                setPage(0);
              }}
            />
          </label>
          {capacity > 0 ? (
            <label className="cw-filter">
              <span>{t('clockworkRedesign.status')}:</span>
              <select
                value={utilization}
                onChange={event => {
                  setUtilization(event.target.value as UtilizationFilter);
                  setPage(0);
                }}
              >
                <option value="all">{t('clockworkRedesign.statusAll')}</option>
                <option value="under">{t('clockworkRedesign.statusUnder', { percent: LOW_UTILIZATION })}</option>
                <option value="over">{t('clockworkRedesign.statusOver')}</option>
              </select>
            </label>
          ) : null}
          <ColumnsMenu columns={OPTIONAL_COLUMNS.filter(isAvailable)} isVisible={isChosen} onToggle={toggleColumn} />
          <GroupingSwitch
            as="span"
            grouped={grouped}
            onChange={next => {
              setGrouped(next);
              if (!next) setPage(0);
            }}
          />
        </span>
      </div>
      {memberTotals.length > 0 ? (
        <TeamMembersTable
          theme={theme}
          rows={grouped ? rows : page.rows}
          // A search shows its matches, whatever groups were open.
          groups={grouped ? { rows: groups, isOpen: name => Boolean(query.trim()) || isOpen(name), toggle } : null}
          show={column => isChosen(column) && isAvailable(column)}
          capacity={capacity}
          sort={sort}
          onSort={sortBy}
          roleOf={roleOf}
          teamRoleOf={teamRoleOf}
          deltaOf={deltaOf}
          categoryName={categoryName}
        />
      ) : (
        <EmptyState
          theme={theme}
          title={t('clockwork.ui.noMemberData')}
          description={t('clockwork.ui.noTeamRecords')}
        />
      )}
      <div className="cw-panel-footer">
        {CLOCKWORK_CATEGORIES.map(category => (
          <span key={category} className="cw-legend">
            <span aria-hidden="true" className="cw-cat-dot" data-category={category} />
            {categoryName(category)}
          </span>
        ))}
        <span className="cw-panel-footer-end">
          {grouped
            ? t('clockworkRedesign.groupSummary', { people: rows.length, groups: groups.length })
            : t('clockworkRedesign.pageInfo', { from: page.from, to: page.to, total: rows.length })}
        </span>
        {!grouped && page.pageCount > 1 ? <Pager page={page.page} pageCount={page.pageCount} onPage={setPage} /> : null}
      </div>
    </section>
  );
}
