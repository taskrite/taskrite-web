import { translate } from '@/i18n';
import { getDateLocale } from '@/lib/format/localeFormatting';
import { localDayKey, parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { CustomerTicketStatus } from '../types';

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

const DONE_STATUSES: CustomerTicketStatus[] = ['resolved', 'closed'];
export const isDone = (status: string) => DONE_STATUSES.includes(status as CustomerTicketStatus);

export const deskText = (locale: string, key: string, params?: Record<string, string | number>) =>
  translate(locale, `customerDesk.${key}`, params);

export const portalText = (locale: string, key: string, params?: Record<string, string | number>) =>
  translate(locale, `customerPortal.${key}`, params);

export function statusTone(status: string): BadgeTone {
  if (status === 'resolved' || status === 'closed') return 'success';
  if (status === 'waiting-on-customer') return 'info';
  if (status === 'waiting-on-operations') return 'warning';
  return 'danger';
}

export function priorityTone(priority: string): BadgeTone {
  if (priority === 'critical') return 'danger';
  if (priority === 'high') return 'warning';
  if (priority === 'medium') return 'info';
  return 'neutral';
}

function toDate(value?: string | null): Date | null {
  if (!value) return null;
  const date = parseBusinessTimestamp(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateTime(locale: string, value?: string | null) {
  const date = toDate(value);
  if (!date) return '-';
  return date.toLocaleString(getDateLocale(locale as 'tr' | 'en'), {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTime(locale: string, value?: string | null) {
  const date = toDate(value);
  if (!date) return '';
  return date.toLocaleTimeString(getDateLocale(locale as 'tr' | 'en'), {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDayLabel(locale: string, value: string | null | undefined, textFn: (key: string) => string) {
  const date = toDate(value);
  if (!date) return '';
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  if (localDayKey(date) === localDayKey(today)) return textFn('today');
  if (localDayKey(date) === localDayKey(yesterday)) return textFn('yesterday');
  return date.toLocaleDateString(getDateLocale(locale as 'tr' | 'en'), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function messageDayKey(value?: string | null) {
  const date = toDate(value);
  return date ? localDayKey(date) : '';
}

export function formatRelative(locale: string, value?: string | null) {
  const date = toDate(value);
  if (!date) return '-';
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return deskText(locale, 'now');
  if (minutes < 60) return deskText(locale, 'minutesAgo', { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return deskText(locale, 'hoursAgo', { count: hours });
  const days = Math.round(hours / 24);
  if (days < 7) return deskText(locale, 'daysAgo', { count: days });
  return date.toLocaleDateString(getDateLocale(locale as 'tr' | 'en'), {
    day: '2-digit',
    month: 'short',
  });
}

export function initials(value?: string | null) {
  const parts = (value ?? '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return parts
    .slice(0, 2)
    .map(part => part[0]?.toLocaleUpperCase() ?? '')
    .join('');
}

export type SystemEvent =
  | { kind: 'status'; from: string; to: string }
  | { kind: 'priority'; from: string; to: string; actorId: number | null }
  | { kind: 'assigned'; userId: number; actorId: number | null }
  | { kind: 'unassigned'; actorId: number | null }
  | { kind: 'customer-resolved' }
  | { kind: 'customer-reopened' };

const toId = (value?: string) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

/** System messages are stored as machine tokens so every locale can render them. */
export function parseSystemEvent(body: string): SystemEvent | null {
  if (!body.startsWith('event:')) return null;
  const [, kind, a, b, c] = body.split(':');
  switch (kind) {
    case 'status':
      return { kind: 'status', from: a ?? '-', to: b ?? '' };
    case 'priority':
      return { kind: 'priority', from: a ?? '', to: b ?? '', actorId: toId(c) };
    case 'assigned': {
      const userId = toId(a);
      return userId ? { kind: 'assigned', userId, actorId: toId(b) } : null;
    }
    case 'unassigned':
      return { kind: 'unassigned', actorId: toId(a) };
    case 'customer-resolved':
      return { kind: 'customer-resolved' };
    case 'customer-reopened':
      return { kind: 'customer-reopened' };
    default:
      return null;
  }
}

export interface TeamMemberOption {
  userId: number;
  name: string;
  email?: string;
  profileImageUrl?: string | null;
}

export function describeDeskEvent(locale: string, event: SystemEvent, memberName: (id: number | null) => string) {
  const status = (value: string) => (value && value !== '-' ? deskText(locale, `status_${value}`) : '-');
  const priority = (value: string) => deskText(locale, `priority_${value}`);
  switch (event.kind) {
    case 'status':
      return deskText(locale, 'event_status', { from: status(event.from), to: status(event.to) });
    case 'priority':
      return deskText(locale, 'event_priority', {
        actor: memberName(event.actorId),
        from: priority(event.from),
        to: priority(event.to),
      });
    case 'assigned':
      return event.actorId === event.userId
        ? deskText(locale, 'event_assignedSelf', { actor: memberName(event.actorId) })
        : deskText(locale, 'event_assigned', { actor: memberName(event.actorId), user: memberName(event.userId) });
    case 'unassigned':
      return deskText(locale, 'event_unassigned', { actor: memberName(event.actorId) });
    case 'customer-resolved':
      return deskText(locale, 'event_customerResolved');
    case 'customer-reopened':
      return deskText(locale, 'event_customerReopened');
    default:
      return '';
  }
}

export function describePortalEvent(locale: string, event: SystemEvent) {
  switch (event.kind) {
    case 'status':
      return portalText(locale, 'event_status', { to: portalText(locale, `status_${event.to}`) });
    case 'customer-resolved':
      return portalText(locale, 'event_customerResolved');
    case 'customer-reopened':
      return portalText(locale, 'event_customerReopened');
    default:
      return null;
  }
}

export function extractTeamMembers(payload: unknown): TeamMemberOption[] {
  const source =
    payload && typeof payload === 'object' && Array.isArray((payload as { members?: unknown }).members)
      ? (payload as { members: unknown[] }).members
      : Array.isArray(payload)
        ? payload
        : [];
  const seen = new Set<number>();
  const members: TeamMemberOption[] = [];
  for (const item of source) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const userId = Number(record.userId ?? record.id);
    if (!Number.isInteger(userId) || userId <= 0 || seen.has(userId)) continue;
    seen.add(userId);
    const name = String(record.name ?? record.displayName ?? record.userName ?? record.email ?? `#${userId}`);
    members.push({
      userId,
      name,
      email: typeof record.email === 'string' ? record.email : undefined,
      profileImageUrl:
        typeof record.profileImageUrl === 'string'
          ? record.profileImageUrl
          : typeof record.avatarUrl === 'string'
            ? record.avatarUrl
            : null,
    });
  }
  return members.sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}
