export type PresenceStatus = 'online' | 'away' | 'busy' | 'inCall' | 'offline' | 'unknown';

function normalizePresenceStatus(value: unknown, isOnline?: boolean): PresenceStatus {
  switch (String(value).toLowerCase()) {
    case 'online':
      return 'online';
    case 'away':
      return 'away';
    case 'busy':
      return 'busy';
    case 'incall':
      return 'inCall';
    case 'offline':
      return 'offline';
    default:
      return isOnline === undefined ? 'unknown' : isOnline ? 'online' : 'offline';
  }
}

/** A person without a reported status is offline once the presence snapshot has loaded, and unknown before that. */
export function resolvePresence(
  statuses: ReadonlyMap<string, PresenceStatus>,
  username: string,
  hydrated: boolean,
): PresenceStatus {
  return statuses.get(username) ?? (hydrated ? 'offline' : 'unknown');
}

export function presenceStatusLabel(status: PresenceStatus, locale: string): string {
  const tr = locale.startsWith('tr');
  const labels = tr
    ? {
        online: 'Çevrimiçi',
        away: 'Uzakta',
        busy: 'Meşgul',
        inCall: 'Görüşmede',
        offline: 'Çevrimdışı',
        unknown: 'Durum bilinmiyor',
      }
    : {
        online: 'Online',
        away: 'Away',
        busy: 'Busy',
        inCall: 'In Call',
        offline: 'Offline',
        unknown: 'Status unknown',
      };
  return labels[status];
}

export type PresenceEvent = {
  username: string;
  isOnline: boolean;
  revision: number;
  status?: string;
};

export type PresenceState = {
  revision: number;
  onlineUsers: Set<string>;
  userRevisions: Map<string, number>;
  statuses: Map<string, PresenceStatus>;
};

export function applyPresenceEvent(state: PresenceState, event: PresenceEvent): PresenceState {
  if (
    !Number.isFinite(event.revision) ||
    !event.username ||
    event.revision <= (state.userRevisions.get(event.username) ?? 0)
  )
    return state;
  const onlineUsers = new Set(state.onlineUsers);
  const status = normalizePresenceStatus(event.status, event.isOnline);
  if (status !== 'offline') onlineUsers.add(event.username);
  else onlineUsers.delete(event.username);
  const userRevisions = new Map(state.userRevisions);
  userRevisions.set(event.username, event.revision);
  const statuses = new Map(state.statuses);
  statuses.set(event.username, status);
  return { revision: Math.max(state.revision, event.revision), onlineUsers, userRevisions, statuses };
}

export function reconcilePresenceSnapshot(
  revision: number,
  users: Array<{ username: string; isOnline: boolean; status?: string }>,
  pending: PresenceEvent[],
): PresenceState {
  const initial: PresenceState = {
    revision,
    onlineUsers: new Set(users.filter(user => user.isOnline).map(user => user.username)),
    userRevisions: new Map(users.map(user => [user.username, revision])),
    statuses: new Map(users.map(user => [user.username, normalizePresenceStatus(user.status, user.isOnline)])),
  };
  return [...pending].sort((a, b) => a.revision - b.revision).reduce(applyPresenceEvent, initial);
}
