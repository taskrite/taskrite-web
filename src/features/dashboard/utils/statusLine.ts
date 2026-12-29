import { getT } from '@/i18n';
import type { DashboardData } from '../types';

type Locale = 'tr' | 'en';
type Translate = (key: string, params?: Record<string, string | number>) => string;

const translator =
  (locale: Locale): Translate =>
  (key, params) =>
    getT(locale)(`dashboardEnterprise.${key}`, params);

function describeWork(work: NonNullable<DashboardData['personalWork']>, t: Translate) {
  if (work.open === 0) return t('statusClear');
  return [
    work.open === 1 ? t('statusOpenOne') : t('statusOpen', { count: work.open }),
    work.overdue > 0 ? t('statusOverdue', { count: work.overdue }) : '',
    work.dueToday > 0 ? t('statusToday', { count: work.dueToday }) : '',
  ]
    .filter(Boolean)
    .join(', ');
}

function describeSprint(name: string, remainingDays: number, t: Translate) {
  if (remainingDays === 0) return t('statusSprintLastDay', { name });
  if (remainingDays === 1) return t('statusSprintOne', { name });
  return t('statusSprint', { name, count: remainingDays });
}

/** One line about the user's own work and the running sprint; empty when neither is known. */
export function buildStatusLine(data: DashboardData | null, showTaskMetrics: boolean, locale: Locale) {
  const t = translator(locale);
  const parts: string[] = [];
  if (showTaskMetrics && data?.personalWork) parts.push(describeWork(data.personalWork, t));
  const sprint = data?.sprintDataAvailable ? data.activeSprints?.[0] : undefined;
  if (sprint && typeof sprint.remainingDays === 'number' && sprint.remainingDays >= 0) {
    parts.push(describeSprint(sprint.name, sprint.remainingDays, t));
  }
  return parts.join(' · ');
}

const MINUTE = 60_000;

export function buildUpdatedLabel(updatedAt: number | null, now: number, locale: Locale) {
  if (updatedAt === null) return '';
  const t = translator(locale);
  const minutes = Math.max(0, Math.floor((now - updatedAt) / MINUTE));
  if (minutes < 1) return t('updatedJustNow');
  if (minutes < 60) return t('updatedMinutes', { count: minutes });
  return t('updatedHours', { count: Math.floor(minutes / 60) });
}
