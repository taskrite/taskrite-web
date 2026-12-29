import { translate } from '@/i18n';
import { toLocaleUpper } from '@/lib/format/localeFormatting';
import type { SlaTone, TicketSla } from '../types';

const assigneeAvatarColors = [
  'bg-amber-500',
  'bg-rose-500',
  'bg-teal-500',
  'bg-emerald-500',
  'bg-cyan-500',
  'bg-indigo-500',
];

export function priorityBorderColor(priority: string) {
  if (priority === 'critical') return 'border-l-red-500';
  if (priority === 'high') return 'border-l-indigo-500';
  if (priority === 'medium') return 'border-l-blue-400';
  return 'border-l-slate-300';
}

export function getAvatarInitials(name: string, locale: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  const initials = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : cleaned.slice(0, 2);
  return toLocaleUpper(initials, locale);
}

export function getAssigneeAvatarColor(name: string): string {
  const index = name.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0) % assigneeAvatarColors.length;
  return assigneeAvatarColors[index];
}

export function isTerminalTicket(status: string) {
  return ['resolved', 'closed', 'completed'].includes(status?.trim().toLowerCase());
}

export function isUnverifiableSla(sla?: TicketSla | null) {
  return !!sla && (sla.status === 'unknown' || sla.isVerifiable === false || sla.resolutionOutcome === 'unknown');
}

export function getSlaTone(sla?: TicketSla | null): SlaTone {
  if (!sla || isUnverifiableSla(sla) || sla.isHistoricalBreach) return 'neutral';
  if (sla.status === 'met') return 'success';
  if (sla.isActiveRisk === false) return 'info';
  if (sla.status === 'breached' || sla.riskLevel === 'critical') return 'danger';
  if (sla.status === 'at-risk' || sla.riskLevel === 'high' || sla.riskLevel === 'medium') return 'warning';
  return 'info';
}

export function getSlaLabel(sla: TicketSla | null | undefined, locale: string) {
  if (!sla) return translate(locale, 'ui.utils.noSla');
  if (isUnverifiableSla(sla)) return translate(locale, 'supportOperations.unknown');
  if (sla.isHistoricalBreach) return translate(locale, 'supportOperations.historicalBreach');
  if (sla.status === 'breached') return translate(locale, 'ui.utils.slaBreached');
  if (sla.status === 'at-risk') return translate(locale, 'ui.utils.risk');
  if (sla.status === 'met') return translate(locale, 'ui.utils.slaMet');
  return translate(locale, 'ui.utils.track');
}

export function formatSlaMinutes(minutes?: number | null, locale = 'tr') {
  const minute = translate(locale, 'supportOperations.minuteUnit'),
    hour = translate(locale, 'supportOperations.hourUnit'),
    day = translate(locale, 'supportOperations.dayUnit');
  const safeMinutes = Math.max(0, Number(minutes || 0));
  if (safeMinutes < 60) return `${safeMinutes} ${minute}`;
  const hours = Math.floor(safeMinutes / 60);
  const rest = safeMinutes % 60;
  if (hours < 24) return rest > 0 ? `${hours} ${hour} ${rest} ${minute}` : `${hours} ${hour}`;
  const days = Math.floor(hours / 24);
  const dayHours = hours % 24;
  return dayHours > 0 ? `${days} ${day} ${dayHours} ${hour}` : `${days} ${day}`;
}
