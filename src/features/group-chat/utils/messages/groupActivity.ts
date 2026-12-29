import { translate } from '@/i18n';
export type GroupActivity = {
  action: 'group_renamed' | 'group_photo_changed' | 'group_photo_removed' | 'member_added' | 'call_ended';
  actorName: string;
  newName?: string;
  oldName?: string;
  memberName?: string;
  /** call_ended: written by the server when a group call ends. */
  durationSeconds?: number;
  participantCount?: number;
  sharedTaskCount?: number;
  sharedFiles?: string[];
};

const count = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0;

const callText = (locale: string, key: string, params?: Record<string, string | number>) =>
  translate(locale, `chatConversation.${key}`, params);

/** "45 sn", "42 dk", "1 sa 5 dk" (English: 45 s, 42 min, 1 h 5 min). */
function formatCallLength(seconds: number, locale: string): string {
  if (seconds < 60) return callText(locale, 'callSeconds', { count: seconds });
  const minutes = Math.round(seconds / 60),
    hours = Math.floor(minutes / 60),
    rest = minutes % 60;
  if (!hours) return callText(locale, 'callMinutes', { count: minutes });
  return rest
    ? callText(locale, 'callHoursMinutes', { hours, minutes: rest })
    : callText(locale, 'callHours', { hours });
}

/** "Görüşme bitti · 42 dk · 5 katılımcı" */
export function formatCallHeadline(activity: GroupActivity, locale: string): string {
  const people = count(activity.participantCount);
  return [
    callText(locale, 'callEnded'),
    formatCallLength(count(activity.durationSeconds), locale),
    callText(locale, people === 1 ? 'callParticipantsOne' : 'callParticipants', { count: people }),
  ].join(' · ');
}

/** What was shared in the chat during the call, e.g. "2 görev, sprint-notlari.pdf"; empty when nothing. */
export function formatCallShared(activity: GroupActivity, locale: string): string {
  const tasks = count(activity.sharedTaskCount);
  const parts = [
    ...(tasks ? [callText(locale, tasks === 1 ? 'callTasksOne' : 'callTasks', { count: tasks })] : []),
    ...(activity.sharedFiles ?? []),
  ];
  return parts.join(', ');
}

/** The call summary as one line, for previews and screen readers. */
function formatCallEnded(activity: GroupActivity, locale: string): string {
  const shared = formatCallShared(activity, locale);
  return (
    formatCallHeadline(activity, locale) + (shared ? ` · ${callText(locale, 'callShared', { items: shared })}` : '')
  );
}

export function parseGroupActivity(value: unknown): GroupActivity | null {
  if (!value || typeof value !== 'object') return null;
  const activity = value as GroupActivity;
  if (typeof activity.actorName !== 'string' || !activity.actorName.trim()) return null;
  if (
    !['group_renamed', 'group_photo_changed', 'group_photo_removed', 'member_added', 'call_ended'].includes(
      activity.action,
    )
  )
    return null;
  if (activity.action === 'call_ended') {
    const files = Array.isArray(activity.sharedFiles)
      ? activity.sharedFiles
          .filter((name): name is string => typeof name === 'string' && Boolean(name.trim()))
          .slice(0, 5)
      : [];
    return {
      action: 'call_ended',
      actorName: activity.actorName,
      durationSeconds: count(activity.durationSeconds),
      participantCount: count(activity.participantCount),
      sharedTaskCount: count(activity.sharedTaskCount),
      sharedFiles: files,
    };
  }
  if (activity.action === 'group_renamed' && (typeof activity.newName !== 'string' || !activity.newName.trim()))
    return null;
  if (activity.action === 'member_added' && (typeof activity.memberName !== 'string' || !activity.memberName.trim()))
    return null;
  return activity;
}

export function formatGroupActivity(activity: GroupActivity, locale: string): string {
  const actor = activity.actorName;
  if (locale.startsWith('tr')) {
    switch (activity.action) {
      case 'group_renamed':
        return `${actor}, grubun adını “${activity.newName}” olarak değiştirdi.`;
      case 'group_photo_changed':
        return `${actor}, grup fotoğrafını değiştirdi.`;
      case 'group_photo_removed':
        return `${actor}, grup fotoğrafını kaldırdı.`;
      case 'member_added':
        return `${actor}, ${activity.memberName} adlı kişiyi gruba ekledi.`;
      case 'call_ended':
        return formatCallEnded(activity, locale);
    }
  }
  switch (activity.action) {
    case 'group_renamed':
      return `${actor} renamed the group to “${activity.newName}”.`;
    case 'group_photo_changed':
      return `${actor} changed the group photo.`;
    case 'group_photo_removed':
      return `${actor} removed the group photo.`;
    case 'member_added':
      return `${actor} added ${activity.memberName} to the group.`;
    case 'call_ended':
      return formatCallEnded(activity, locale);
  }
}
