import React from 'react';
import { translate } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import {
  fetchSprintAnalytics,
  fetchSprintHistory,
  type SprintAnalytics,
  type SprintHistoryPage,
} from '../api/sprintPlanningApi';
import { buildBurndownSeries } from '../utils/sprintAnalyticsModel';
import { useQuery } from '@tanstack/react-query';

const sprintHistoryQueryKey = (productId: number, sprintId: number | undefined, page: number, refreshVersion: number) =>
  [
    'task-backlog',
    'product',
    productId,
    'sprint-history',
    { sprintId: sprintId ?? null, page, refreshVersion },
  ] as const;

/** "Türkiye Saati" / "Türkiye Time" instead of the raw IANA id; falls back to the id when the runtime cannot name it. */
function timeZoneName(zone: string, locale: string) {
  try {
    const part = new Intl.DateTimeFormat(locale, { timeZone: zone, timeZoneName: 'longGeneric' })
      .formatToParts(new Date())
      .find(item => item.type === 'timeZoneName');
    return part?.value ?? zone;
  } catch {
    return zone;
  }
}

export function SprintHistoryCharts({
  productId,
  sprintId,
  theme,
  refreshVersion,
  locale,
}: {
  productId: number;
  sprintId?: number;
  theme: 'light' | 'dark';
  refreshVersion: number;
  locale: 'tr' | 'en';
}) {
  const t = (key: string, values?: Record<string, string | number>) =>
    translate(locale, `sprintWorkspace.${key}`, values);
  const workspace = getWorkspaceStyles(theme);
  const [page, setPage] = React.useState(1);
  const query = useQuery<{ history: SprintHistoryPage; analytics: SprintAnalytics | null }>({
    // refreshVersion is part of the key so a parent-driven refresh still reloads without sharing stale pages.
    queryKey: sprintHistoryQueryKey(productId, sprintId, page, refreshVersion),
    queryFn: async ({ signal }) => {
      const [history, analytics] = await Promise.all([
        fetchSprintHistory(productId, page, signal),
        sprintId ? fetchSprintAnalytics(sprintId, signal) : Promise.resolve(null),
      ]);
      return { history, analytics };
    },
    retry: false,
  });
  const state = {
    loading: query.isPending,
    error: query.isError ? query.error : null,
    history: query.data?.history ?? null,
    analytics: query.data?.analytics ?? null,
  };
  const card = `rounded-md border p-4 ${workspace.surface}`;
  if (state.loading)
    return (
      <p role="status" className={`lg:col-span-2 ${workspace.textSecondary}`}>
        {t('loading')}
      </p>
    );
  if (state.error != null)
    return (
      <div role="alert" className={`lg:col-span-2 text-sm ${workspace.textSecondary}`}>
        {getApiErrorMessage(state.error, { locale, operation: 'sprint.manage' })}{' '}
        <button
          type="button"
          className="text-blue-500 underline"
          onClick={() => {
            void query.refetch();
          }}
        >
          {t('retry')}
        </button>
      </div>
    );
  const history = state.history!;
  const measured = history.items.filter(item => item.historyAvailable);
  const burndown = state.analytics ? buildBurndownSeries(state.analytics) : [];
  return (
    <>
      <section className={card}>
        <h3 className={`text-sm font-semibold ${workspace.textPrimary}`}>{t('velocity')}</h3>
        <p className={`mt-1 text-xs ${workspace.textMuted}`}>
          {t('average')}:{' '}
          {history.averageVelocity == null
            ? t('noHistory')
            : `${history.averageVelocity.toLocaleString(locale, { maximumFractionDigits: 1 })} SP`}
        </p>
        {measured.length ? (
          <div className="mt-3 h-56" role="img" aria-label={t('velocity')}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={measured}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ background: theme === 'dark' ? '#0f172a' : '#fff', borderColor: '#64748b' }} />
                <Bar name={t('donePoints')} dataKey="completedStoryPoints" fill="#3b82f6" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className={`mt-3 text-sm ${workspace.textSecondary}`}>{t('noHistory')}</p>
        )}
        <div className={`mt-3 max-h-48 overflow-y-auto text-xs ${workspace.textSecondary}`}>
          <table className="w-full text-left">
            <thead>
              <tr>
                <th className="py-2">Sprint</th>
                <th>
                  {t('donePoints')} / {t('points')}
                </th>
                <th>{t('total')}</th>
              </tr>
            </thead>
            <tbody>
              {history.items.map(item => (
                <tr key={item.sprintId} className={`border-t ${workspace.border}`}>
                  <th className="py-2 font-medium">{item.name}</th>
                  <td>
                    {item.historyAvailable
                      ? `${item.completedStoryPoints} / ${item.plannedStoryPoints} SP`
                      : 'Geçmiş yok'}
                  </td>
                  <td>
                    {item.historyAvailable
                      ? `${item.completedTasks}/${item.totalTasks} · %${item.completionPercent}`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {history.totalPages > 1 && (
          <div className="mt-3 flex items-center gap-3 text-xs">
            <button
              type="button"
              disabled={page === 1}
              onClick={() => setPage(value => value - 1)}
              className="text-blue-500 disabled:opacity-40"
            >
              {t('previous')}
            </button>
            <span className={workspace.textSecondary}>
              {page}/{history.totalPages}
            </span>
            <button
              type="button"
              disabled={page >= history.totalPages}
              onClick={() => setPage(value => value + 1)}
              className="text-blue-500 disabled:opacity-40"
            >
              {t('next')}
            </button>
          </div>
        )}
      </section>
      <section className={card}>
        <h3 className={`text-sm font-semibold ${workspace.textPrimary}`}>{t('burndown')}</h3>
        {state.analytics?.historyAvailable ? (
          <>
            <p className={`mt-1 text-xs ${workspace.textMuted}`}>
              {t('timeZone', { zone: timeZoneName(state.analytics.calendarTimeZone, locale) })} ·{' '}
              {state.analytics.historyComplete
                ? t('historyComplete')
                : `${t('daysMissing')}: ${state.analytics.missingDays}`}
              {state.analytics.scheduleChanged ? ` · ${t('scheduleChanged')}` : ''}
            </p>
            <div className="mt-3 h-56" role="img" aria-label={t('burndown')}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={burndown}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.15} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11 }}
                    tickFormatter={date => `${date.slice(8, 10)}.${date.slice(5, 7)}`}
                  />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip
                    contentStyle={{ background: theme === 'dark' ? '#0f172a' : '#fff', borderColor: '#64748b' }}
                  />
                  <Line
                    name={t('ideal')}
                    type="linear"
                    dataKey="ideal"
                    stroke="#94a3b8"
                    strokeDasharray="4 4"
                    dot={false}
                    connectNulls={false}
                  />
                  <Line
                    name={t('remaining')}
                    type="linear"
                    dataKey="remaining"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                    connectNulls={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p className={`text-xs ${workspace.textMuted}`}>{t('observed')}</p>
            <div className={`mt-3 max-h-32 overflow-auto text-xs ${workspace.textSecondary}`}>
              <table className="w-full text-left">
                <thead>
                  <tr>
                    <th>{t('day')}</th>
                    <th>{t('pointsChange')}</th>
                    <th>{t('donePoints')}</th>
                  </tr>
                </thead>
                <tbody>
                  {state.analytics.daily.map(day => (
                    <tr key={day.snapshotDate}>
                      <td className="py-1">{day.snapshotDate.slice(0, 10)}</td>
                      <td>
                        +{day.addedStoryPoints} / −{day.removedStoryPoints}
                      </td>
                      <td>{day.completedStoryPoints}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className={`mt-3 text-sm ${workspace.textSecondary}`}>{t(sprintId ? 'noDaily' : 'chooseSprint')}</p>
        )}
      </section>
    </>
  );
}
