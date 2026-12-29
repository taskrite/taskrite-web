import type { Message, MessageCategory } from '../types';

const KNOWN_CATEGORIES = ['system', 'support', 'team', 'alert'];

// Server rows already carry the Message fields; only id, category and the read flag need coercing.
export type MessageDto = Omit<Message, 'id' | 'category' | 'read'> & {
  id?: number | string;
  category?: string;
  read?: boolean;
  isRead?: boolean;
};

export function normalizeMessage(item: MessageDto): Message {
  const known = KNOWN_CATEGORIES.includes(item.category ?? '');
  return {
    ...item,
    id: Number(item.id),
    category: known ? (item.category as MessageCategory) : 'notification',
    read: Boolean(item.isRead ?? item.read),
  };
}

/** Stored messages of a server page; the last row wins when an id is sent twice. */
export function normalizeMessages(rows: MessageDto[]): Message[] {
  const stored = rows.filter(row => Number(row.id) > 0);
  return Array.from(new Map(stored.map(row => [Number(row.id), normalizeMessage(row)])).values());
}

export type MessageMutation = { type: 'read' | 'delete'; id: number } | { type: 'read-all' };

export function applyMutation(messages: Message[], mutation: MessageMutation): Message[] {
  switch (mutation.type) {
    case 'read-all':
      return messages.map(message => ({ ...message, read: true }));
    case 'delete':
      return messages.filter(message => message.id !== mutation.id);
    case 'read':
      return messages.map(message => (message.id === mutation.id ? { ...message, read: true } : message));
  }
}

/** The server also counts messages beyond the loaded page, so one change lowers its count by at most one. */
export function unreadCountAfter(count: number, messages: Message[], mutation: MessageMutation): number {
  if (mutation.type === 'read-all') return 0;
  const wasUnread = messages.some(message => message.id === mutation.id && !message.read);
  return Math.max(0, count - (wasUnread ? 1 : 0));
}
