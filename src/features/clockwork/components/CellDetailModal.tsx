import React from 'react';
import UserAvatar from '@/components/ui/UserAvatar';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useI18n } from '@/context/LanguageContext';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import type { FormatDate, Task, ThemeMode, TimeEntry, WorkCategory } from '../types';
import { timedEntries, workingSpan } from '../utils/daySpan';
import { isClockworkBillable, type ClockworkTimesheetCell, type ClockworkTimesheetSelection } from '../utils/model';
import { sumBillableHours, sumHours } from '../utils/summary';
import { DAILY_TARGET_HOURS, formatClock, isMissingDay, percent } from '../utils/workload';
import { minutesToClock } from '../utils/worklogForm';
import { CloseIcon, NextIcon, PreviousIcon } from './ClockworkIcons';
import { EmptyState } from './ClockworkShared';
import { DayTimeline } from './DayTimeline';

/** One person's worklogs of one day, opened from a timesheet cell. */
export function CellDetailModal({
  theme,
  cell,
  tasks,
  canAdd,
  formatDate,
  canEdit,
  onClose,
  onAdd,
  onEntryClick,
  onEntryEdit,
  roleName,
  avatarUrl,
  weekCells,
  todayKey,
  getCategoryLabel = category => category,
  onSelectDate,
}: {
  theme: ThemeMode;
  cell: ClockworkTimesheetSelection | null;
  tasks?: Map<number, Task>;
  canAdd: boolean;
  formatDate: FormatDate;
  canEdit: (entry?: TimeEntry | null) => boolean;
  onClose: () => void;
  onAdd: () => void;
  onEntryClick: (entry: TimeEntry) => void;
  onEntryEdit: (entry: TimeEntry) => void;
  roleName?: string;
  avatarUrl?: string | null;
  /** The person's seven days, to move between them without closing the dialog. */
  weekCells?: ClockworkTimesheetCell[];
  todayKey?: string;
  getCategoryLabel?: (category: WorkCategory) => string;
  onSelectDate?: (date: string) => void;
}) {
  const { t } = useI18n();
  const panel = React.useRef<HTMLDivElement>(null);
  useDialogFocus(Boolean(cell), panel, onClose);

  if (!cell) return null;

  const total = sumHours(cell.entries);
  const timed = timedEntries(cell.entries);
  const dayIndex = weekCells?.findIndex(item => item.date === cell.date) ?? -1;
  const go = (offset: number) => {
    const target = weekCells?.[dayIndex + offset];
    if (target && onSelectDate) onSelectDate(target.date);
  };
  const isMissing = (date: string, hours: number) => (todayKey ? isMissingDay(date, hours, todayKey) : false);
  const titleOf = (entry: TimeEntry) =>
    (entry.taskId && tasks?.get(entry.taskId)?.title) || entry.task || t('clockworkWave.noTask');

  const handleKey = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!weekCells || (event.target as HTMLElement).closest('input, textarea, select')) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    go(event.key === 'ArrowLeft' ? -1 : 1);
  };

  return (
    <div
      role="presentation"
      className="cw-modal-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        ref={panel}
        aria-modal="true"
        aria-labelledby="cw-day-title"
        className="clockwork-modal cw-day-modal"
        onKeyDown={handleKey}
      >
        <header className="cw-day-header">
          <div className="cw-day-person">
            <UserAvatar displayName={cell.developer} profileImageUrl={avatarUrl} size="md" isDark={theme === 'dark'} />
            <div className="min-w-0">
              <h2 id="cw-day-title">{cell.developer}</h2>
              <p>
                {formatDate(cell.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                {roleName ? ` · ${roleName}` : ''}
              </p>
            </div>
          </div>
          <div className="cw-day-actions">
            {weekCells && onSelectDate ? (
              <div className="cw-period-nav">
                <button
                  type="button"
                  className="cw-icon-btn"
                  disabled={dayIndex <= 0}
                  onClick={() => go(-1)}
                  aria-label={t('clockworkRedesign.previousDay')}
                >
                  <PreviousIcon />
                </button>
                <button
                  type="button"
                  className="cw-icon-btn"
                  disabled={dayIndex < 0 || dayIndex >= weekCells.length - 1}
                  onClick={() => go(1)}
                  aria-label={t('clockworkRedesign.nextDay')}
                >
                  <NextIcon />
                </button>
              </div>
            ) : null}
            <button
              type="button"
              className="cw-icon-btn cw-icon-btn-bordered"
              onClick={onClose}
              aria-label={t('clockwork.ui.close')}
            >
              <CloseIcon />
            </button>
          </div>
        </header>

        {weekCells && onSelectDate ? (
          <nav aria-label={t('clockworkRedesign.weekDays')} className="cw-day-week">
            {weekCells.map(({ date, hours }) => (
              <button
                key={date}
                type="button"
                aria-current={date === cell.date ? 'date' : undefined}
                onClick={() => onSelectDate(date)}
                data-state={hours > 0 ? 'logged' : isMissing(date, hours) ? 'missing' : 'empty'}
              >
                <span>{formatDate(date, { weekday: 'short', day: 'numeric' })}</span>
                <strong>{hours > 0 ? formatClock(hours) : '—'}</strong>
              </button>
            ))}
          </nav>
        ) : null}

        <div className="cw-day-body">
          <DayMetrics entries={cell.entries} total={total} span={workingSpan(timed)} />

          {cell.entries.length > 0 ? (
            <>
              {timed.length > 0 ? <DayTimeline timed={timed} titleOf={titleOf} /> : null}
              <DayEntriesTable
                entries={cell.entries}
                total={total}
                titleOf={titleOf}
                getCategoryLabel={getCategoryLabel}
                canEdit={canEdit}
                onOpen={onEntryClick}
                onEdit={onEntryEdit}
                onAdd={canAdd ? onAdd : undefined}
              />
            </>
          ) : (
            <div className="cw-day-empty">
              <EmptyState
                theme={theme}
                title={t('clockwork.ui.noWorklogsCell')}
                description={
                  canAdd
                    ? t('clockwork.ui.addWorklogHint')
                    : isMissing(cell.date, total)
                      ? t('clockworkRedesign.missingDayNote')
                      : t('clockwork.ui.noDeveloperWorklogsDay')
                }
                compact
                action={
                  canAdd ? (
                    <WorkspaceButton theme={theme} variant="primary" onClick={onAdd}>
                      {t('clockwork.ui.addWorklog')}
                    </WorkspaceButton>
                  ) : undefined
                }
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DayMetrics({
  entries,
  total,
  span,
}: {
  entries: TimeEntry[];
  total: number;
  span: { first: number; last: number } | null;
}) {
  const { t } = useI18n();
  const billable = sumBillableHours(entries);
  const metrics = [
    {
      label: t('clockwork.ui.total'),
      value: formatClock(total),
      hint: t('clockworkRedesign.worklogCount', { count: entries.length }),
    },
    {
      label: t('clockwork.ui.billable'),
      value: formatClock(billable),
      hint: total > 0 ? t('clockworkRedesign.rate', { percent: percent(billable, total) }) : '—',
    },
    {
      label: t('clockworkRedesign.dailyTargetLabel'),
      value: t('clockworkRedesign.pct', { value: percent(total, DAILY_TARGET_HOURS) }),
      hint: t('clockworkRedesign.dailyTarget', { target: formatClock(DAILY_TARGET_HOURS) }),
    },
    {
      label: t('clockworkRedesign.workingSpan'),
      value: span ? `${minutesToClock(span.first)} – ${minutesToClock(span.last)}` : '—',
      hint: t('clockworkRedesign.firstAndLast'),
    },
  ];
  return (
    <dl className="clockwork-metrics enterprise-metric-grid cw-day-kpis">
      {metrics.map(metric => (
        <div key={metric.label} className="clockwork-metric enterprise-metric">
          <dt className="enterprise-metric-label">{metric.label}</dt>
          <dd className="enterprise-metric-value">{metric.value}</dd>
          <dd className="enterprise-metric-hint">{metric.hint}</dd>
        </div>
      ))}
    </dl>
  );
}

function DayEntriesTable({
  entries,
  total,
  titleOf,
  getCategoryLabel,
  canEdit,
  onOpen,
  onEdit,
  onAdd,
}: {
  entries: TimeEntry[];
  total: number;
  titleOf: (entry: TimeEntry) => string;
  getCategoryLabel: (category: WorkCategory) => string;
  canEdit: (entry: TimeEntry) => boolean;
  onOpen: (entry: TimeEntry) => void;
  onEdit: (entry: TimeEntry) => void;
  /** Missing when worklogs cannot be added for this person. */
  onAdd?: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="cw-table-wrap">
      <table className="cw-table cw-day-table">
        <thead>
          <tr>
            <th scope="col">{t('clockwork.ui.time')}</th>
            <th scope="col">{t('clockworkRedesign.task')}</th>
            <th scope="col">{t('clockworkWave.project')}</th>
            <th scope="col">{t('clockwork.ui.category')}</th>
            <th scope="col">{t('clockwork.ui.billing')}</th>
            <th scope="col" className="cw-num">
              {t('clockwork.ui.duration')}
            </th>
            <th scope="col">
              <span className="sr-only">{t('clockwork.ui.worklogActions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {entries.map(entry => {
            const title = titleOf(entry);
            const billable = isClockworkBillable(entry);
            return (
              <tr key={entry.id}>
                <td className="cw-muted cw-nowrap">
                  {entry.startTime && entry.endTime ? `${entry.startTime} – ${entry.endTime}` : '—'}
                </td>
                <td>
                  <button type="button" onClick={() => onOpen(entry)} className="cw-row-link" title={title}>
                    {entry.taskId ? <span className="cw-key">{taskKey(entry.taskId)}</span> : null}
                    <span>{title}</span>
                  </button>
                </td>
                <td>{entry.project}</td>
                <td>
                  <span className="cw-cat">
                    <span aria-hidden="true" className="cw-cat-dot" data-category={entry.category} />
                    {getCategoryLabel(entry.category)}
                  </span>
                </td>
                <td className={billable ? 'cw-success-text' : 'cw-muted'}>
                  {billable ? t('clockwork.ui.billable') : t('clockwork.ui.nonBillableLabel')}
                </td>
                <td className="cw-num cw-strong">{formatClock(entry.hours)}</td>
                <td className="cw-num">
                  {canEdit(entry) ? (
                    <button type="button" className="cw-small-btn" onClick={() => onEdit(entry)}>
                      {t('clockwork.ui.edit')}
                    </button>
                  ) : null}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" colSpan={5}>
              {t('clockworkRedesign.dayTotal')}
            </th>
            <td className="cw-num cw-strong">{formatClock(total)}</td>
            <td className="cw-num">
              {onAdd ? (
                <button type="button" className="cw-link-btn" onClick={onAdd}>
                  {t('clockworkRedesign.addShort')}
                </button>
              ) : null}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
