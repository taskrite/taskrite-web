import { getT } from '@/i18n';

type Locale = 'tr' | 'en';

const STATUS_KEYS: Record<string, string> = {
  open: 'open',
  'in-progress': 'inProgress',
  resolved: 'resolved',
  closed: 'closed',
  reopened: 'reopened',
  completed: 'completed',
};

/** Unknown values are shown as the server sent them. */
export function supportStatusText(locale: Locale, status?: string) {
  const key = status ? STATUS_KEYS[status.toLowerCase()] : undefined;
  return key ? getT(locale)(`supportTickets.statusLabels.${key}`) : (status ?? '');
}

export function supportPriorityText(locale: Locale, priority: string) {
  const key = `supportTickets.priorityLabels.${priority.toLowerCase()}`;
  const label = getT(locale)(key);
  return label === key ? priority : label;
}
