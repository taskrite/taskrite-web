import { getT } from '@/i18n';
import { taskKey } from '@/features/task-management/utils/taskKey';
import { turkishNotificationText } from './serverNotificationText';

// Assignment notifications created before the task title was included carry this fixed text.
const LEGACY_ASSIGNMENT_CONTENT = 'Your task assignment has changed.';

/** "AM-12 · Title" for task notifications (assignment, watched task) that name their task; null for older ones. */
function assignedTaskLabel(message: { content: string; actionUrl?: string | null }): string | null {
  const title = (message.content ?? '').trim();
  if (!title || title === LEGACY_ASSIGNMENT_CONTENT) return null;
  const match = /^\/crm\/products\/(\d+)\/tasks\/(\d+)$/.exec(message.actionUrl ?? '');
  return match ? `${taskKey(match[2], match[1])} · ${title}` : title;
}
export function notificationCopy(
  message: { icon?: string; title: string; content: string; actionUrl?: string | null },
  locale: string,
) {
  if (message.icon === 'support-ticket') {
    const labels: Record<string, [string, string]> = {
      TicketCreated: ['Yeni destek talebi', 'New support ticket'],
      TicketAssigned: ['Destek talebi atandı', 'Support ticket assigned'],
      TicketTransferred: ['Destek talebi aktarıldı', 'Support ticket transferred'],
      CustomerReplied: ['Yeni müşteri yanıtı', 'New customer reply'],
      InternalNoteAdded: ['Yeni iç not', 'New internal note'],
      SLAWarning: ['SLA uyarısı', 'SLA warning'],
      SLABreached: ['SLA süresi aşıldı', 'SLA breached'],
      SLAEscalated: ['Destek talebi eskale edildi', 'Support ticket escalated'],
    };
    return {
      title:
        labels[message.title]?.[locale === 'tr' ? 0 : 1] ||
        (locale === 'tr' ? 'Destek güncellemesi' : 'Support update'),
      content:
        locale === 'tr' ? 'Destek talebindeki güncellemeyi görüntüleyin.' : 'View the update in the support ticket.',
    };
  }
  const kind = (
    {
      'task-assigned': 'assigned',
      'task-unassigned': 'unassigned',
      'ticket-reply': 'ticketReply',
      'task-watch-comment': 'watchComment',
      'task-watch-moved': 'watchMoved',
    } as Record<string, string>
  )[message.icon ?? ''];
  if (!kind) {
    const { title, content } = message;
    return (locale === 'tr' && turkishNotificationText({ title, content })) || { title, content };
  }
  const t = getT(locale === 'tr' ? 'tr' : 'en');
  const task = kind === 'ticketReply' ? null : assignedTaskLabel(message);
  return {
    title: t(`personalNotifications.${kind}`),
    content: task ? t(`personalNotifications.${kind}BodyWithTask`, { task }) : t(`personalNotifications.${kind}Body`),
  };
}
