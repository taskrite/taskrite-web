import { parseEmbedMessage } from '../messages/messageFormatting';
import type { ChatMessage } from '../../types';

export type MessageSearchKind = 'all' | 'files' | 'work' | 'links';
export type MessageSearchHitKind = 'text' | 'link' | 'file' | 'task' | 'ticket' | 'code';

export interface MessageSearchHit {
  message: ChatMessage;
  kind: MessageSearchHitKind;
  /** What the hit shows and matches: the text, or a shared item's name/title. */
  text: string;
}

const URL_PATTERN = /https?:\/\/[^\s<>"']+/i;

/** Searchable text of one message; null for messages that carry nothing to find (GIFs, polls, system notices). */
function searchableMessage(
  message: ChatMessage,
  titles?: ReadonlyMap<string, string>,
): { kind: MessageSearchHitKind; text: string } | null {
  const embed = parseEmbedMessage(message.message);
  if (!embed) return { kind: URL_PATTERN.test(message.message) ? 'link' : 'text', text: message.message };
  // Task/request embeds are reference-only (the title is loaded separately with its own access check),
  // so the title comes from the already-authorized shared items list when the message has none.
  const known = titles?.get(message.id) ?? '';
  switch (embed.type) {
    case 'cdn_file':
      return { kind: 'file', text: String(embed.file.originalName ?? '') };
    case 'task':
      return { kind: 'task', text: String(embed.task.title ?? '') || known };
    case 'support_ticket':
      return { kind: 'ticket', text: String(embed.ticket.title ?? '') || known };
    case 'code':
      return { kind: 'code', text: `${embed.code.title ?? ''} ${embed.code.content ?? ''}`.trim() };
    default:
      return null;
  }
}

const KIND_FILTER: Record<Exclude<MessageSearchKind, 'all'>, MessageSearchHitKind[]> = {
  files: ['file'],
  work: ['task', 'ticket'],
  links: ['link'],
};

// Turkish letters fold to their plain form so "odeme" finds "Ödeme" and the reverse. Each mapping is one
// character to one character, so match positions stay valid for highlighting the original text.
const FOLD: Record<string, string> = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' };
const normalize = (value: string) =>
  value
    .normalize('NFC')
    .toLocaleLowerCase('tr')
    .replace(/[çğıöşüâîû]/g, letter => FOLD[letter]);

/**
 * Searches the messages already in memory. Text, shared file names, task/ticket titles and code are matched;
 * a type or sender filter alone (no text) lists everything of that kind. Newest first.
 */
export function searchConversationMessages(
  messages: ChatMessage[],
  query: string,
  filters: { kind?: MessageSearchKind; senderUsername?: string; titles?: ReadonlyMap<string, string> } = {},
): MessageSearchHit[] {
  const needle = normalize(query.trim());
  const kind = filters.kind ?? 'all';
  const sender = filters.senderUsername?.trim().toLowerCase() ?? '';
  if (!needle && kind === 'all' && !sender) return [];
  const hits: MessageSearchHit[] = [];
  for (let index = messages.length - 1; index >= 0; index--) {
    const message = messages[index];
    if (message.deliveryStatus === 'sending' || message.deliveryStatus === 'failed') continue;
    if (sender && message.username.toLowerCase() !== sender) continue;
    const searchable = searchableMessage(message, filters.titles);
    if (!searchable) continue;
    if (kind !== 'all' && !KIND_FILTER[kind].includes(searchable.kind)) continue;
    if (needle && !normalize(searchable.text).includes(needle)) continue;
    hits.push({ message, kind: searchable.kind, text: searchable.text });
  }
  return hits;
}

/** Splits text around matches so the view can mark them without innerHTML. */
export function highlightParts(text: string, query: string): { text: string; match: boolean }[] {
  const needle = query.trim();
  if (!needle) return [{ text, match: false }];
  const lower = normalize(text);
  const target = normalize(needle);
  const parts: { text: string; match: boolean }[] = [];
  let cursor = 0;
  for (let found = lower.indexOf(target); found !== -1; found = lower.indexOf(target, cursor)) {
    if (found > cursor) parts.push({ text: text.slice(cursor, found), match: false });
    parts.push({ text: text.slice(found, found + target.length), match: true });
    cursor = found + target.length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts;
}

/** Snippet centred on the first match so long messages still show why they matched. */
export function snippetAround(text: string, query: string, radius = 70): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const needle = query.trim();
  if (!needle) return flat.length > radius * 2 ? `${flat.slice(0, radius * 2)}…` : flat;
  const found = normalize(flat).indexOf(normalize(needle));
  if (found === -1 || flat.length <= radius * 2)
    return flat.length > radius * 2 ? `${flat.slice(0, radius * 2)}…` : flat;
  const start = Math.max(0, found - radius);
  const end = Math.min(flat.length, found + needle.length + radius);
  return `${start > 0 ? '…' : ''}${flat.slice(start, end)}${end < flat.length ? '…' : ''}`;
}
