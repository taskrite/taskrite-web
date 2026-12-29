import { getT } from '@/i18n';

type Text = { title: string; content: string };

/** Sentences of the API, with the names and dates inside them in braces. Keep in step with the API texts. */
interface ServerText {
  key: string;
  title: string;
  /** Absent when the content holds only user text, which is shown as it is. */
  content?: string;
}

const SERVER_TEXTS: ServerText[] = [
  { key: 'eventStarted', title: 'Event started', content: '{event} has started.' },
  { key: 'eventReminder', title: 'Event reminder', content: '{event} starts on {date}.' },
  { key: 'mentionedBy', title: '{name} mentioned you in a message' },
  { key: 'mentioned', title: 'You were mentioned in a chat', content: 'Open the conversation to read the message.' },
  { key: 'productInvitation', title: 'New product invitation', content: 'You were invited to {product} as {role}.' },
  { key: 'customerTicketAssigned', title: 'Customer ticket assigned to you' },
  { key: 'customerReplied', title: 'Customer replied' },
  { key: 'customerReopened', title: 'Customer reopened the ticket' },
  {
    key: 'followedTicketReply',
    title: 'New reply on a ticket you follow',
    content: 'A new reply was added to {ticket}.',
  },
  {
    key: 'followedTicketStatus',
    title: 'The status of a ticket you follow changed',
    content: '{ticket}: {oldStatus} → {newStatus}',
  },
  { key: 'taskDueToday', title: 'Task due today', content: '{task} in {product} is due on {date}.' },
  { key: 'taskDueTomorrow', title: 'Task due tomorrow', content: '{task} in {product} is due on {date}.' },
  {
    key: 'progressRequested',
    title: 'Progress update requested',
    content: 'Please respond to the update request on the assigned work item.',
  },
  {
    key: 'progressReminder',
    title: 'Progress update reminder',
    content: 'Please respond to the update request on the assigned work item.',
  },
];

/** The values standing in for the names of the pattern; null when the text is another sentence. */
function readValues(pattern: string, text: string): Record<string, string> | null {
  const names: string[] = [];
  const source = pattern
    .replace(/[.*+?^$()|[\]\\]/g, '\\$&')
    .replace(/\{(\w+)\}/g, (_, name: string) => (names.push(name), '([\\s\\S]+)'));
  const match = new RegExp(`^${source}$`).exec(text);
  return match && Object.fromEntries(names.map((name, index) => [name, match[index + 1]]));
}

const STATUS_KEYS: Record<string, string> = {
  Open: 'open',
  'In progress': 'inProgress',
  Reopened: 'reopened',
  Resolved: 'resolved',
  Completed: 'completed',
  Closed: 'closed',
};

/** "2026-03-04 09:30" as "04.03.2026 09:30". */
const turkishDate = (value: string) => value.replace(/^(\d{4})-(\d{2})-(\d{2})/, '$3.$2.$1');

/**
 * The API writes its notifications in English. Returns the Turkish text of one it is known to send;
 * null for any other text, which is shown as it was sent.
 */
export function turkishNotificationText({ title, content }: Text): Text | null {
  for (const text of SERVER_TEXTS) {
    const titleValues = readValues(text.title, title);
    if (!titleValues) continue;
    const t = getT('tr');
    const translate = (part: 'title' | 'content', found: Record<string, string>) => {
      const values = { ...found };
      if (values.date) values.date = turkishDate(values.date);
      for (const name of ['oldStatus', 'newStatus'])
        if (STATUS_KEYS[values[name]]) values[name] = t(`serverNotifications.status.${STATUS_KEYS[values[name]]}`);
      return t(`serverNotifications.${text.key}.${part}`, values);
    };
    const contentValues = text.content ? readValues(text.content, content) : null;
    return {
      title: translate('title', titleValues),
      content: contentValues ? translate('content', contentValues) : content,
    };
  }
  return null;
}
