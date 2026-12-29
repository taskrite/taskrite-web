import Groups2OutlinedIcon from '@/components/icons/material/Groups2Outlined';
import { getT } from '@/i18n';
import type { DashboardData } from '../types';
import { formatDuration, formatNumber } from '../utils/metricFormat';
import { chartColors, chartTooltip } from './chartTheme';
import { DashboardCard, DashboardEmpty } from './DashboardCard';
import { TeamWeeklyChart } from './LazyDashboardCharts';
import type { ThemeMode } from './toneClasses';

type Locale = 'tr' | 'en';
type TeamWeekly = NonNullable<DashboardData['teamWeekly']>;
type Week = TeamWeekly['weeks'][number];

const WIDE_LAYOUT_WIDTH = 720;

function weekLabel(weekStart: string, locale: Locale) {
  const date = new Date(`${weekStart.slice(0, 10)}T12:00:00`);
  return Number.isFinite(date.getTime())
    ? date.toLocaleDateString(locale === 'tr' ? 'tr-TR' : 'en-US', { day: 'numeric', month: 'short' })
    : weekStart;
}

function weeklyTranslator(locale: Locale) {
  return (key: string, params?: Record<string, string | number>) =>
    getT(locale)(`dashboardEnterprise.weekly.${key}`, params);
}

function signOf(difference: number) {
  if (difference > 0) return '+';
  return difference < 0 ? '−' : '±';
}

type TeamWeeklyWidgetProps = {
  data: DashboardData | null;
  theme: ThemeMode;
  locale: Locale;
  width: number;
};

/** Completed tasks and resolved tickets of the team per week. */
export function TeamWeeklyWidget({ data, theme, locale, width }: TeamWeeklyWidgetProps) {
  const t = weeklyTranslator(locale);
  const weekly = data?.teamWeekly;
  const hasResults = weekly?.weeks.some(week => week.completedTasks > 0 || week.resolvedTickets > 0);
  return (
    <DashboardCard
      title={getT(locale)('dashboardEnterprise.widgets.team-weekly.title')}
      subtitle={t('subtitle')}
      icon={<Groups2OutlinedIcon />}
    >
      {!weekly || !hasResults ? (
        <DashboardEmpty title={t('empty')} icon={<Groups2OutlinedIcon />} />
      ) : (
        <div className="de-weekly" data-wide={width >= WIDE_LAYOUT_WIDTH}>
          <WeeklyTiles weekly={weekly} locale={locale} />
          <div className="de-weekly-main">
            <WeeklyChart weeks={weekly.weeks} theme={theme} locale={locale} />
            {weekly.members.length > 0 && <WeeklyMembers members={weekly.members} locale={locale} />}
          </div>
        </div>
      )}
    </DashboardCard>
  );
}

function WeeklyTiles({ weekly, locale }: { weekly: TeamWeekly; locale: Locale }) {
  const t = weeklyTranslator(locale);
  const current = weekly.weeks[weekly.weeks.length - 1];
  const previous: Week | undefined = weekly.weeks[weekly.weeks.length - 2];
  const compareWithPrevious = (metric: 'completedTasks' | 'resolvedTickets') => {
    if (!previous) return t('noPrevious');
    const difference = current[metric] - previous[metric];
    return t('vsPrevious', { value: `${signOf(difference)}${formatNumber(Math.abs(difference), locale)}` });
  };
  const tiles = [
    {
      key: 'tasks',
      label: t('tasks'),
      value: formatNumber(current.completedTasks, locale),
      hint: compareWithPrevious('completedTasks'),
      color: chartColors.created,
    },
    {
      key: 'tickets',
      label: t('tickets'),
      value: formatNumber(current.resolvedTickets, locale),
      hint: compareWithPrevious('resolvedTickets'),
      color: chartColors.completed,
    },
    {
      key: 'resolution',
      label: t('resolution'),
      value: formatDuration(weekly.averageResolutionMinutes, locale),
      hint: getT(locale)('dashboardEnterprise.kpi.periodHint'),
      color: undefined,
    },
  ];
  return (
    <dl className="de-weekly-tiles">
      {tiles.map(tile => (
        <div key={tile.key}>
          <dt>
            {tile.color && <i aria-hidden="true" style={{ background: tile.color }} />}
            {tile.label}
          </dt>
          <dd>{tile.value}</dd>
          <span>{tile.hint}</span>
        </div>
      ))}
    </dl>
  );
}

function WeeklyChart({ weeks, theme, locale }: { weeks: Week[]; theme: ThemeMode; locale: Locale }) {
  const t = weeklyTranslator(locale);
  const chartData = weeks.map(week => ({ ...week, label: weekLabel(week.weekStart, locale) }));
  const description = chartData
    .map(
      week =>
        `${t('week', { date: week.label })}: ${t('tasks')} ${week.completedTasks}, ${t('tickets')} ${week.resolvedTickets}`,
    )
    .join('; ');
  return (
    <div className="de-weekly-chart">
      <div className="de-chart-legend">
        <span>
          <i style={{ background: chartColors.created }} />
          {t('tasks')}
        </span>
        <span>
          <i style={{ background: chartColors.completed }} />
          {t('tickets')}
        </span>
      </div>
      <div className="de-weekly-canvas" role="img" aria-label={description}>
        <TeamWeeklyChart
          data={chartData}
          theme={theme}
          tasksLabel={t('tasks')}
          ticketsLabel={t('tickets')}
          renderTooltip={(week, active) =>
            active && week ? <WeeklyTooltip week={week} theme={theme} locale={locale} /> : null
          }
        />
      </div>
    </div>
  );
}

function WeeklyTooltip({ week, theme, locale }: { week: Week; theme: ThemeMode; locale: Locale }) {
  const t = weeklyTranslator(locale);
  return (
    <div role="tooltip" style={{ ...chartTooltip(theme), padding: '8px 12px', minWidth: 190 }}>
      <strong className="mb-1 block">{t('week', { date: weekLabel(week.weekStart, locale) })}</strong>
      <div className="de-tooltip-row">
        <span>
          <i style={{ background: chartColors.created }} />
          {t('tasks')}
        </span>
        <strong>{formatNumber(week.completedTasks, locale)}</strong>
      </div>
      <div className="de-tooltip-row">
        <span>
          <i style={{ background: chartColors.completed }} />
          {t('tickets')}
        </span>
        <strong>{formatNumber(week.resolvedTickets, locale)}</strong>
      </div>
    </div>
  );
}

function WeeklyMembers({ members, locale }: { members: TeamWeekly['members']; locale: Locale }) {
  const t = weeklyTranslator(locale);
  return (
    <div className="de-weekly-members">
      <h3>{t('membersTitle')}</h3>
      <table>
        <thead>
          <tr>
            <th scope="col">{t('member')}</th>
            <th scope="col">{t('tasks')}</th>
            <th scope="col">{t('tickets')}</th>
          </tr>
        </thead>
        <tbody>
          {members.map((member, index) => (
            <tr key={`${member.name}-${index}`}>
              <th scope="row" title={member.name}>
                {member.name}
              </th>
              <td>{formatNumber(member.completedTasks, locale)}</td>
              <td>{formatNumber(member.resolvedTickets, locale)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
