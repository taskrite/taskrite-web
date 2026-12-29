import { translate } from '@/i18n';
import { field, int, text } from '@/lib/api/payload';
import type { ParsedEmbedMessage, SupportTicket, Task } from '../../types';
import type { ChatLocale } from '../dateFormatting';
import { formatGroupActivity, parseGroupActivity } from './groupActivity';

type Embed = NonNullable<ParsedEmbedMessage>;
/** Reads one kind of embed; null when its payload is missing. */
type EmbedParser = (source: Record<string, unknown>) => ParsedEmbedMessage;

// Anybody can type an embed by hand, so nothing about its fields can be taken for granted: a value of the wrong
// type would otherwise break the conversation for everyone who opens it.
const textOrUndefined = (value: unknown) => (typeof value === 'string' ? value : undefined);
const numberOrUndefined = (value: unknown) => (typeof value === 'number' ? value : undefined);

/** The plain values of a shared record; null when there is no record. */
function plainFields(record: unknown): Record<string, unknown> | null {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return null;
  return Object.fromEntries(Object.entries(record).filter(([, value]) => typeof value !== 'object'));
}

function parseFile(source: Record<string, unknown>): ParsedEmbedMessage {
  const file = field(source, 'file', 'File');
  const mimeType = field(file, 'mimeType', 'MimeType') ?? '';
  if (!plainFields(file) || typeof mimeType !== 'string') return null;
  return {
    type: 'cdn_file',
    file: {
      id: int(file, 'id', 'Id'),
      originalName: textOrUndefined(field(file, 'originalName', 'OriginalName')) ?? '',
      mimeType,
      fileSize: numberOrUndefined(field(file, 'fileSize', 'FileSize')),
    },
  };
}

function parseCode(source: Record<string, unknown>): ParsedEmbedMessage {
  if (!field(source, 'code', 'Code', 'content', 'Content')) return null;
  // Older messages carry the fields on the message itself.
  const code = field(source, 'code', 'Code') ?? source;
  return {
    type: 'code',
    code: {
      language: text(code, ['language', 'Language'], 'text'),
      title: textOrUndefined(field(code, 'title', 'Title')),
      content: text(code, ['content', 'Content']),
    },
  };
}

function parseGif(source: Record<string, unknown>): ParsedEmbedMessage {
  if (!field(source, 'gif', 'Gif', 'mediaUrl', 'MediaUrl')) return null;
  const gif = field(source, 'gif', 'Gif') ?? source;
  return {
    type: 'gif',
    gif: {
      provider: text(gif, ['provider', 'Provider'], 'configured'),
      gifId: text(gif, ['gifId', 'GifId', 'id', 'Id']),
      previewUrl: text(gif, ['previewUrl', 'PreviewUrl', 'mediaUrl', 'MediaUrl']),
      mediaUrl: text(gif, ['mediaUrl', 'MediaUrl', 'previewUrl', 'PreviewUrl']),
      width: numberOrUndefined(field(gif, 'width', 'Width')),
      height: numberOrUndefined(field(gif, 'height', 'Height')),
      alt: textOrUndefined(field(gif, 'alt', 'Alt')),
    },
  };
}

// A Map, because the type comes from the message text and may be any string ("constructor").
const EMBED_PARSERS = new Map<unknown, EmbedParser>([
  [
    'group_activity',
    source => {
      const activity = parseGroupActivity(source.activity);
      return activity ? { type: 'group_activity', activity } : null;
    },
  ],
  [
    'task',
    source => {
      const task = plainFields(field(source, 'task', 'Task'));
      return task ? { type: 'task', task: task as unknown as Task } : null;
    },
  ],
  [
    'support_ticket',
    source => {
      const ticket = plainFields(field(source, 'ticket', 'Ticket'));
      return ticket ? { type: 'support_ticket', ticket: ticket as unknown as SupportTicket } : null;
    },
  ],
  ['cdn_file', parseFile],
  ['code', parseCode],
  ['gif', parseGif],
  [
    'poll',
    source => {
      const poll = field(source, 'poll', 'Poll');
      return poll ? { type: 'poll', poll } : null;
    },
  ],
]);

/** The shared record, file or notice a message carries; null for ordinary text. */
export function parseEmbedMessage(rawMessage: string): ParsedEmbedMessage {
  // Supported embeds are JSON objects. Ordinary chat text needs no JSON parse/exception.
  if (typeof rawMessage !== 'string' || !rawMessage.trimStart().startsWith('{')) return null;
  try {
    const source: Record<string, unknown> = JSON.parse(rawMessage);
    return EMBED_PARSERS.get(field(source, 'type', 'Type'))?.(source) ?? null;
  } catch {
    return null;
  }
}

const MAX_PREVIEW_LENGTH = 28;

const PREVIEW_KEYS: Record<Exclude<Embed['type'], 'group_activity' | 'cdn_file'>, string> = {
  task: 'auto.groupChat_previewTask',
  support_ticket: 'auto.groupChat_previewTicket',
  code: 'auto.groupChat_previewCode',
  gif: 'auto.groupChat_previewGif',
  poll: 'auto.groupChat_previewPoll',
};

/** One short line for the conversation list: the kind of a shared item, or the start of the text. */
export function formatLastMessagePreview(message: string, locale: ChatLocale): string {
  const embed = parseEmbedMessage(message);
  if (!embed) {
    const content = message || '';
    return content.substring(0, MAX_PREVIEW_LENGTH) + (content.length > MAX_PREVIEW_LENGTH ? '...' : '');
  }
  if (embed.type === 'group_activity') return formatGroupActivity(embed.activity, locale);
  if (embed.type === 'cdn_file') {
    const isImage = embed.file.mimeType.startsWith('image/');
    return translate(locale, isImage ? 'auto.groupChat_previewPhoto' : 'auto.groupChat_previewDocument');
  }
  return translate(locale, PREVIEW_KEYS[embed.type]);
}

const KILOBYTE = 1024;
const MEGABYTE = 1024 * KILOBYTE;
const GIGABYTE = 1024 * MEGABYTE;

export function formatFileSize(size: number | string | undefined, locale?: string): string {
  if (!size && size !== 0) return '';
  const normalizedSize = Number(size) || 0;
  if (normalizedSize < KILOBYTE) return `${normalizedSize} B`;
  if (normalizedSize < MEGABYTE) return `${Math.round(normalizedSize / KILOBYTE)} KB`;
  const isGigabyte = normalizedSize >= GIGABYTE;
  const amount = normalizedSize / (isGigabyte ? GIGABYTE : MEGABYTE);
  const value = locale
    ? amount.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
    : amount.toFixed(1);
  return `${value} ${isGigabyte ? 'GB' : 'MB'}`;
}

export function isImageMimeType(mimeType?: string | null): boolean {
  const normalized = String(mimeType || '').toLowerCase();
  return ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'].includes(normalized);
}

export function getReadableFileType(mimeType?: string | null, fileName?: string | null): string {
  const normalized = String(mimeType || '').toLowerCase();
  const extension = String(fileName || '')
    .split('.')
    .pop()
    ?.toLowerCase();
  if (isImageMimeType(normalized)) return 'Image';
  if (normalized.includes('pdf') || extension === 'pdf') return 'PDF Document';
  if (normalized.includes('word') || ['doc', 'docx'].includes(String(extension))) return 'Word Document';
  if (
    normalized.includes('excel') ||
    normalized.includes('spreadsheet') ||
    ['xls', 'xlsx', 'csv'].includes(String(extension))
  )
    return 'Excel Spreadsheet';
  if (normalized.includes('powerpoint') || ['ppt', 'pptx'].includes(String(extension))) return 'Presentation';
  if (
    normalized.includes('zip') ||
    normalized.includes('rar') ||
    normalized.includes('archive') ||
    ['zip', 'rar', '7z'].includes(String(extension))
  )
    return 'Archive';
  if (normalized.startsWith('text/') || ['txt', 'md', 'json', 'xml', 'csv'].includes(String(extension)))
    return 'Text File';
  return 'File';
}

export function normalizeCodeLanguage(value: string): string {
  const normalized = String(value || 'text')
    .trim()
    .toLowerCase();
  if (normalized === 'javascript') return 'js';
  if (normalized === 'typescript') return 'ts';
  if (normalized === 'csharp' || normalized === 'c#') return 'cs';
  if (normalized === 'plain text' || normalized === 'plaintext') return 'text';
  return normalized;
}
