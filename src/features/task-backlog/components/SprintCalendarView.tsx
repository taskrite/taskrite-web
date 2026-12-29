import React from 'react';

import EnterpriseState from '@/components/feedback/EnterpriseState';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { translate, type Locale } from '@/i18n';
import { formatDateSafe, type SprintItem } from '@/features/task-management';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import {
  buildCalendarSprints,
  buildSprintCalendarRange,
  buildCalendarViewTicks,
  getOverlappingSprints,
  getTodayOffsetPercent,
} from '../utils/sprintCalendarModel';
import { startOfToday } from '../utils/dueDate';

type ThemeMode = 'light' | 'dark';

type SprintCalendarViewProps = {
  theme: ThemeMode;
  locale: Locale;
  sprintTargets: SprintItem[];
  statusLabel: (status: string) => string;
  onCreateSprint: () => void;
  onOpenSprint: (sprint: SprintItem) => void;
  onScheduleSprint: (sprint: SprintItem) => void;
};

function formatCalendarDate(date: Date, locale: Locale) {
  return new Intl.DateTimeFormat(locale === 'tr' ? 'tr-TR' : 'en-US', {
    day: '2-digit',
    month: 'short',
  }).format(date);
}

export function SprintCalendarView({
  theme,
  locale,
  sprintTargets,
  statusLabel,
  onCreateSprint,
  onOpenSprint,
  onScheduleSprint,
}: SprintCalendarViewProps) {
  const t = (key: string) => translate(locale, `sprintWorkspace.${key}`);
  const [view, setView] = React.useState<'week' | 'month'>('week');
  const workspace = getWorkspaceStyles(theme);

  const today = React.useMemo(startOfToday, []);

  const calendarSprints = React.useMemo(() => buildCalendarSprints(sprintTargets, today), [sprintTargets, today]);
  const sprintCalendarRange = React.useMemo(() => buildSprintCalendarRange(calendarSprints), [calendarSprints]);
  const sprintCalendarTicks = React.useMemo(
    () => buildCalendarViewTicks(sprintCalendarRange, view),
    [sprintCalendarRange, view],
  );
  const todayOffsetPercent = React.useMemo(
    () => getTodayOffsetPercent(sprintCalendarRange, today),
    [sprintCalendarRange, today],
  );

  return (
    <div className="px-4 py-4 sm:px-6 lg:px-8">
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
        <section
          className={`min-w-0 overflow-hidden rounded-md border shadow-[0_18px_46px_-42px_rgba(15,23,42,0.38)] ${workspace.surface}`}
        >
          <div className={`border-b px-5 py-4 ${workspace.border} bg-white/85 dark:bg-slate-950/35`}>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <h2 className={`mt-2 text-lg font-semibold ${workspace.textPrimary}`}>{t('timeline')}</h2>
                <p className={`mt-1 max-w-3xl text-sm ${workspace.textSecondary}`}>
                  {t('overlaps')} · {t('missingDates')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className={`flex rounded-md border p-0.5 ${workspace.border}`} aria-label={t('timeline')}>
                  {(['week', 'month'] as const).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={view === mode}
                      onClick={() => setView(mode)}
                      className={`rounded px-3 py-1.5 text-xs font-semibold ${view === mode ? 'bg-blue-600 text-white' : workspace.textSecondary}`}
                    >
                      {t(mode === 'week' ? 'weekly' : 'monthly')}
                    </button>
                  ))}
                </div>
                <WorkspaceButton theme={theme} variant="primary" onClick={onCreateSprint}>
                  {t('plan')}
                </WorkspaceButton>
              </div>
            </div>
          </div>

          <div className="p-5">
            {sprintCalendarRange ? (
              <div className="space-y-4">
                <div className={`grid gap-3 sm:grid-cols-3 ${workspace.textSecondary}`}>
                  {[
                    {
                      label: t('calendarRange'),
                      value: `${formatCalendarDate(sprintCalendarRange.start, locale)} - ${formatCalendarDate(sprintCalendarRange.end, locale)}`,
                    },
                    { label: t('dated'), value: calendarSprints.filter(item => item.hasDates).length },
                    {
                      label: t('inRange'),
                      value: calendarSprints.find(item => item.isCurrent)?.sprint.name || t('none'),
                    },
                  ].map(metric => (
                    <div
                      key={metric.label}
                      className={`rounded-md border px-3 py-3 border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-950/35`}
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tr-color-text-secondary)]">
                        {metric.label}
                      </div>
                      <div className={`mt-1 truncate text-sm font-semibold ${workspace.textPrimary}`}>
                        {metric.value}
                      </div>
                    </div>
                  ))}
                </div>

                <div
                  tabIndex={0}
                  role="region"
                  aria-label={t('timeline')}
                  className={`sprint-calendar-scroll overflow-x-auto rounded-md border ${workspace.border}`}
                >
                  <div
                    style={{
                      minWidth: 350 + Math.max(620, sprintCalendarRange.totalDays * (view === 'week' ? 20 : 7)),
                    }}
                  >
                    <div
                      className={`grid min-w-[980px] grid-cols-[220px_minmax(620px,1fr)_130px] gap-3 border-b px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--tr-color-text-secondary)] border-tr-border bg-tr-surface-muted`}
                    >
                      <span>Sprint</span>
                      <span>{t('timeline')}</span>
                      <span>{t('status')}</span>
                    </div>
                    <div
                      className={`grid min-w-[980px] grid-cols-[220px_minmax(620px,1fr)_130px] gap-3 border-b px-4 py-2 text-[11px] font-semibold text-[var(--tr-color-text-secondary)] border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-950/80`}
                    >
                      <span />
                      <div className="relative h-6">
                        <div className="absolute inset-x-0 top-3 h-px bg-current opacity-20" />
                        {sprintCalendarTicks.map(tick => {
                          const offsetDays = Math.round(
                            (tick.getTime() - sprintCalendarRange.start.getTime()) / 86400000,
                          );
                          const left = Math.min(100, Math.max(0, (offsetDays / sprintCalendarRange.totalDays) * 100));
                          return (
                            <span
                              key={tick.toISOString()}
                              className="absolute top-0 -translate-x-1/2 whitespace-nowrap"
                              style={{ left: `${left}%` }}
                            >
                              {formatCalendarDate(tick, locale)}
                            </span>
                          );
                        })}
                      </div>
                      <span />
                    </div>
                    <div className={`divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900/35`}>
                      {calendarSprints
                        .filter(item => item.hasDates)
                        .map(item => {
                          const offsetDays = Math.max(
                            0,
                            Math.round((item.start!.getTime() - sprintCalendarRange.start.getTime()) / 86400000),
                          );
                          const widthDays = Math.max(1, item.durationDays ?? 1);
                          const left = (offsetDays / sprintCalendarRange.totalDays) * 100;
                          const width = (widthDays / sprintCalendarRange.totalDays) * 100;
                          const overlaps = getOverlappingSprints(item, calendarSprints);
                          const tone =
                            item.sprint.status === 'active'
                              ? 'bg-blue-600 text-white'
                              : item.sprint.status === 'completed'
                                ? 'bg-slate-600 text-white'
                                : item.sprint.status === 'planned'
                                  ? 'bg-blue-300 text-slate-950'
                                  : 'bg-amber-400 text-slate-950';

                          return (
                            <div
                              key={item.sprint.id}
                              className="grid min-w-[980px] grid-cols-[220px_minmax(620px,1fr)_130px] gap-3 px-4 py-4"
                            >
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => onOpenSprint(item.sprint)}
                                  className={`block max-w-full truncate text-left text-sm font-semibold hover:underline ${workspace.textPrimary}`}
                                >
                                  {item.sprint.name}
                                </button>
                                {overlaps.length > 0 && (
                                  <div
                                    title={overlaps.map(other => other.sprint.name).join(', ')}
                                    className="mt-1 text-[11px] text-[var(--tr-status-warning-text)]"
                                  >
                                    {t('overlapCount')}: {overlaps.length}
                                  </div>
                                )}
                                <div className={`mt-1 text-xs ${workspace.textSecondary}`}>
                                  {item.durationDays} {t('calendarDays')}
                                </div>
                                {(item.sprint.status === 'active' || item.sprint.status === 'planned') && (
                                  <button
                                    type="button"
                                    onClick={() => onScheduleSprint(item.sprint)}
                                    className={`mt-1 text-xs hover:underline text-blue-700 dark:text-blue-300`}
                                  >
                                    {t('schedule')}
                                  </button>
                                )}
                              </div>
                              <div className="min-w-0">
                                <div
                                  className={`relative h-14 overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/70`}
                                >
                                  {sprintCalendarTicks.map(tick => (
                                    <div
                                      key={tick.getTime()}
                                      className={`absolute inset-y-0 border-l ${workspace.border}`}
                                      style={{
                                        left: `${(Math.round((tick.getTime() - sprintCalendarRange.start.getTime()) / 86400000) / sprintCalendarRange.totalDays) * 100}%`,
                                      }}
                                    />
                                  ))}
                                  {todayOffsetPercent != null ? (
                                    <div
                                      className="absolute inset-y-1 z-10 w-px bg-emerald-400"
                                      style={{ left: `${todayOffsetPercent}%` }}
                                    >
                                      <span className="absolute -top-1 left-1 rounded-full bg-emerald-300 px-1.5 py-0.5 text-[11px] font-bold uppercase text-slate-950">
                                        {translate(locale, 'taskWorkspace.today')}
                                      </span>
                                    </div>
                                  ) : null}
                                  <button
                                    type="button"
                                    aria-label={`${item.sprint.name} · ${t('details')}`}
                                    onClick={() => onOpenSprint(item.sprint)}
                                    className={`absolute top-1/2 flex h-8 -translate-y-1/2 items-center justify-between rounded-md px-2 text-[11px] font-semibold shadow-sm ${tone}`}
                                    style={{ left: `${left}%`, width: `${width}%` }}
                                    title={`${item.sprint.name}: ${formatDateSafe(item.sprint.startDate || '')} - ${formatDateSafe(item.sprint.endDate || '')}`}
                                  >
                                    <span className="truncate">{formatCalendarDate(item.start!, locale)}</span>
                                    <span className="ml-2 truncate">{formatCalendarDate(item.end!, locale)}</span>
                                  </button>
                                </div>
                                <div
                                  className={`mt-2 flex items-center justify-between text-[11px] ${workspace.textSecondary}`}
                                >
                                  <span>{formatDateSafe(item.sprint.startDate || '')}</span>
                                  <span>{formatDateSafe(item.sprint.endDate || '')}</span>
                                </div>
                              </div>
                              <div className="flex items-center">
                                <span
                                  className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${workspace.badge}`}
                                >
                                  {statusLabel(item.sprint.status)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <EnterpriseState title={t('noTimeline')} variant="empty" compact />
            )}
          </div>
        </section>

        <aside
          className={`self-start rounded-md border p-4 shadow-[0_18px_46px_-42px_rgba(15,23,42,0.38)] xl:sticky xl:top-28 ${workspace.surface}`}
        >
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[var(--tr-color-text-secondary)]">
            {t('missingDates')}
          </h3>
          <div className="mt-3 space-y-3">
            {calendarSprints
              .filter(item => !item.hasDates)
              .map(item => (
                <div
                  key={item.sprint.id}
                  className={`rounded-md border p-3 border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-950/35`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className={`truncate text-sm font-semibold ${workspace.textPrimary}`}>
                        {item.sprint.name}
                      </div>
                      <div className={`mt-1 text-xs ${workspace.textSecondary}`}>
                        {item.hasDates
                          ? `${formatDateSafe(item.sprint.startDate || '')} - ${formatDateSafe(item.sprint.endDate || '')}`
                          : t('missingDate')}
                      </div>
                    </div>
                    <span className={`rounded-full border px-2 py-1 text-[11px] font-semibold ${workspace.badge}`}>
                      {statusLabel(item.sprint.status)}
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenSprint(item.sprint)}
                      className={`text-xs font-semibold hover:underline text-blue-700 dark:text-blue-300`}
                    >
                      {t('details')}
                    </button>
                    <button
                      type="button"
                      disabled={item.sprint.status !== 'planned' && item.sprint.status !== 'active'}
                      onClick={() => onScheduleSprint(item.sprint)}
                      className={`rounded border px-2 py-1 text-xs disabled:opacity-50 ${workspace.buttonSecondary}`}
                    >
                      {t('schedule')}
                    </button>
                  </div>
                  {item.sprint.goal ? (
                    <p className={`mt-2 line-clamp-2 text-xs ${workspace.textSecondary}`}>{item.sprint.goal}</p>
                  ) : null}
                  {item.sprint.capacityPoints != null && (
                    <p className="mt-3 text-[11px] text-[var(--tr-color-text-secondary)]">
                      {item.sprint.capacityPoints} SP
                    </p>
                  )}
                </div>
              ))}
            {calendarSprints.length > 0 && calendarSprints.every(item => item.hasDates) && (
              <p className={`text-sm ${workspace.textSecondary}`}>{t('none')}</p>
            )}
            {calendarSprints.length === 0 ? (
              <EnterpriseState title={t('noSprints')} description={t('noSprintsHint')} variant="empty" compact />
            ) : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
