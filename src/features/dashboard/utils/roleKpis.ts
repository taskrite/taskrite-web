import { getT } from '@/i18n';
import type { DashboardData } from '../types';
import type { DashboardRole } from './dashboardRole';
import { formatDuration, formatNumber, formatPercent } from './metricFormat';

type Locale = 'tr' | 'en';

export type Kpi = {
  key: string;
  label: string;
  value: string;
  hint: string;
  tone: 'neutral' | 'danger' | 'warning' | 'info' | 'success';
  /** Where a click leads; a KPI without a target is plain text. */
  opens?: 'tasks' | 'support';
};

type KpiContext = {
  data: DashboardData;
  t: (key: string, params?: Record<string, string | number>) => string;
  count: (value: number | null | undefined) => string;
  locale: Locale;
};

function slaKpi({ data, t, locale }: KpiContext): Kpi {
  const isMeasured = (data.slaObservationCount ?? 0) > 0 && Number.isFinite(data.slaComplianceRate);
  return {
    key: 'sla',
    label: t('sla'),
    value: isMeasured ? formatPercent(data.slaComplianceRate, locale) : '—',
    hint: isMeasured ? t('periodHint') : t('noData'),
    tone: 'success',
  };
}

function firstResponseKpi({ data, t, locale }: KpiContext): Kpi {
  const observations = data.firstResponseObservationCount ?? 0;
  const value = observations > 0 ? formatDuration(data.averageFirstResponseMinutes, locale) : '—';
  return {
    key: 'first-response',
    label: t('firstResponse'),
    value,
    hint: value === '—' ? t('noData') : t('firstResponseHint', { count: observations }),
    tone: 'info',
  };
}

function developerKpis({ data, t, count }: KpiContext): Kpi[] {
  const { personalWork: work, attentionSummary: attention } = data;
  const kpis: Kpi[] = [
    {
      key: 'open',
      label: t('myOpen'),
      value: count(work?.open ?? data.myOpenTaskCount),
      hint: t('myOpenHint'),
      tone: 'neutral',
      opens: 'tasks',
    },
    {
      key: 'overdue',
      label: t('overdue'),
      value: count(work?.overdue ?? attention?.overdueTasks),
      hint: t('overdueHint'),
      tone: 'danger',
      opens: 'tasks',
    },
    {
      key: 'today',
      label: t('dueToday'),
      value: count(work?.dueToday ?? attention?.dueTodayTasks),
      hint: t('dueTodayHint'),
      tone: 'warning',
      opens: 'tasks',
    },
  ];
  if (work) {
    kpis.push({
      key: 'upcoming',
      label: t('upcoming'),
      value: count(work.upcoming),
      hint: t('upcomingHint'),
      tone: 'info',
      opens: 'tasks',
    });
  }
  kpis.push({
    key: 'completed',
    label: t('completed'),
    value: count(work?.completedInPeriod ?? data.completedTasks),
    hint: t('periodHint'),
    tone: 'success',
  });
  return kpis;
}

function supportKpis(context: KpiContext): Kpi[] {
  const { data, t, count } = context;
  return [
    {
      key: 'tickets',
      label: t('openTickets'),
      value: count(data.openSupportTickets),
      hint: t('openTicketsHint'),
      tone: 'neutral',
      opens: 'support',
    },
    {
      key: 'critical',
      label: t('critical'),
      value: count(data.criticalTickets),
      hint: t('criticalHint'),
      tone: 'danger',
      opens: 'support',
    },
    {
      key: 'unassigned',
      label: t('unassigned'),
      value: count(data.attentionSummary?.unassignedTickets),
      hint: t('unassignedHint'),
      tone: 'warning',
      opens: 'support',
    },
    slaKpi(context),
    firstResponseKpi(context),
  ];
}

function managerKpis(context: KpiContext): Kpi[] {
  const { data, t, count, locale } = context;
  const sprint = data.sprintDataAvailable ? data.activeSprints?.[0] : undefined;
  const kpis: Kpi[] = [
    {
      key: 'team-open',
      label: t('teamOpen'),
      value: count(data.myOpenTaskCount),
      hint: t('teamOpenHint'),
      tone: 'neutral',
      opens: 'tasks',
    },
    {
      key: 'overdue',
      label: t('overdue'),
      value: count(data.attentionSummary?.overdueTasks),
      hint: t('overdueHint'),
      tone: 'danger',
      opens: 'tasks',
    },
  ];
  if (sprint) {
    kpis.push({
      key: 'sprint',
      label: t('sprint'),
      value: sprint.totalTasks ? formatPercent((100 * sprint.completedTasks) / sprint.totalTasks, locale) : '—',
      hint: t('sprintHint', { name: sprint.name, days: Math.max(0, sprint.remainingDays ?? 0) }),
      tone: 'info',
    });
  }
  kpis.push(
    {
      key: 'tickets',
      label: t('openTickets'),
      value: count(data.openSupportTickets),
      hint: t('criticalTicketsHint', { count: data.criticalTickets ?? 0 }),
      tone: 'warning',
      opens: 'support',
    },
    slaKpi(context),
  );
  return kpis;
}

const KPIS_BY_ROLE: Record<DashboardRole, (context: KpiContext) => Kpi[]> = {
  developer: developerKpis,
  support: supportKpis,
  manager: managerKpis,
};

/** The key figures that matter for the role: own work, the ticket queue or the team. */
export function buildRoleKpis(role: DashboardRole, data: DashboardData, locale: Locale): Kpi[] {
  return KPIS_BY_ROLE[role]({
    data,
    locale,
    t: (key, params) => getT(locale)(`dashboardEnterprise.kpi.${key}`, params),
    count: value => formatNumber(value, locale),
  });
}
