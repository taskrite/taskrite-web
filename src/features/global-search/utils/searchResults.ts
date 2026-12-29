import { taskKey } from '@/features/task-management/utils/taskKey';

export type SearchRecordType = 'task' | 'ticket' | 'todo';

/** The identifier users see elsewhere for the same record: AM-12 for tasks, SUP-12 for tickets; todos have none. */
export function searchRecordKey(type: SearchRecordType, id: number): string | null {
  if (type === 'task') return taskKey(id);
  if (type === 'ticket') return `SUP-${id}`;
  return null;
}
export type SearchResult = {
  id: number;
  type: SearchRecordType;
  title: string;
  description?: string;
  status?: string;
  priority?: string;
  context?: string;
  dueDate?: string;
  url: string;
};

export const searchLocale = (locale: string) => (locale.startsWith('tr') ? 'tr' : 'en');
const foldSearchText = (value: unknown, locale: string) => String(value ?? '').toLocaleLowerCase(searchLocale(locale));

/** English and Turkish names of the built-in statuses and priorities; custom ones are shown as they are. */
const METADATA_LABELS: Record<string, [string, string]> = {
  todo: ['To do', 'Yapılacak'],
  'in-progress': ['In progress', 'Devam ediyor'],
  inprogress: ['In progress', 'Devam ediyor'],
  review: ['Review', 'İncelemede'],
  done: ['Done', 'Tamamlandı'],
  completed: ['Completed', 'Tamamlandı'],
  'ready-to-deploy': ['Ready to deploy', 'Yayına hazır'],
  production: ['Production', 'Yayında'],
  open: ['Open', 'Açık'],
  resolved: ['Resolved', 'Çözüldü'],
  closed: ['Closed', 'Kapalı'],
  low: ['Low', 'Düşük'],
  medium: ['Medium', 'Orta'],
  high: ['High', 'Yüksek'],
  critical: ['Critical', 'Kritik'],
};

export function searchMetadataLabel(value: string, locale: string) {
  return METADATA_LABELS[value.toLowerCase()]?.[locale.startsWith('tr') ? 1 : 0] ?? value;
}

// Each folded character keeps its original span, including case-fold expansions (İ → i̇).
export function searchHighlightParts(
  text: string,
  query: string,
  locale: string,
): Array<{ text: string; match: boolean }> {
  const term = foldSearchText(query.trim(), locale);
  if (!term) return [{ text, match: false }];
  let folded = '',
    offset = 0;
  const spans: Array<{ start: number; end: number }> = [];
  for (const char of text) {
    const lower = foldSearchText(char, locale);
    folded += lower;
    for (let i = 0; i < lower.length; i++) spans.push({ start: offset, end: offset + char.length });
    offset += char.length;
  }
  const parts: Array<{ text: string; match: boolean }> = [];
  let cursor = 0,
    from = 0;
  while (from < folded.length) {
    const index = folded.indexOf(term, from);
    if (index < 0) break;
    const start = spans[index].start,
      end = spans[index + term.length - 1].end;
    if (start >= cursor) {
      if (start > cursor) parts.push({ text: text.slice(cursor, start), match: false });
      parts.push({ text: text.slice(start, end), match: true });
      cursor = end;
    }
    from = index + term.length;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false });
  return parts.length ? parts : [{ text, match: false }];
}

function searchArray(data: unknown): Record<string, unknown>[] {
  if (Array.isArray(data)) return data.filter(item => item && typeof item === 'object');
  if (data && typeof data === 'object') {
    for (const key of ['items', 'tasks', 'tickets', 'todos']) {
      const value = (data as Record<string, unknown>)[key];
      if (Array.isArray(value)) return searchArray(value);
    }
  }
  return [];
}

/** Descriptions are stored as Markdown or editor HTML; the one-line preview shows only the readable words. */
export function searchPreviewText(value: string, maxLength = 140): string {
  const plain = value
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>+|[-*+]\s+\[[ xX]\]|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|~~)(.+?)\1/g, '$2')
    .replace(/(^|[^\w*])[*_]([^*_\s][^*_]*?)[*_](?![\w*])/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > maxLength ? `${plain.slice(0, maxLength - 1).trimEnd()}…` : plain;
}

type SearchSource = { path: string; limit: number; contextField?: string; showsDueDate?: boolean };

const SOURCES: Record<SearchRecordType, SearchSource> = {
  task: { path: '/crm/task-management', limit: 8, contextField: 'sprintName' },
  ticket: { path: '/crm/support-tickets', limit: 8, contextField: 'toDepartment' },
  todo: { path: '/crm/todos', limit: 6, showsDueDate: true },
};

const SEARCHED_FIELDS = ['title', 'description', 'assignee', 'status', 'priority', 'fromDepartment', 'toDepartment'];

/** The APIs answer in camelCase or PascalCase, depending on the endpoint. */
const readField = (item: Record<string, unknown>, name: string) =>
  item[name] ?? item[name[0].toUpperCase() + name.slice(1)];

const readText = (item: Record<string, unknown>, name: string) => {
  const value = readField(item, name);
  return typeof value === 'string' ? value.trim() : '';
};

/** Turns a source's response into results; records that do not contain the query themselves are left out. */
export function normalizeSearchResults(
  type: SearchRecordType,
  data: unknown,
  query: string,
  locale: string,
): SearchResult[] {
  const { path, limit, contextField, showsDueDate } = SOURCES[type];
  const term = foldSearchText(query.trim(), locale);
  const matches = (value: unknown) => foldSearchText(value, locale).includes(term);
  const results = new Map<number, SearchResult>();
  for (const item of searchArray(data)) {
    const id = Number(readField(item, 'id'));
    if (!Number.isSafeInteger(id) || id <= 0 || results.has(id)) continue;
    if (!matches(id) && !SEARCHED_FIELDS.some(name => matches(readField(item, name)))) continue;
    results.set(id, {
      id,
      type,
      title: readText(item, 'title') || searchRecordKey(type, id) || String(id),
      description: searchPreviewText(readText(item, 'description')),
      status: readText(item, 'status'),
      priority: readText(item, 'priority'),
      context: contextField ? readText(item, contextField) : '',
      dueDate: showsDueDate ? readText(item, 'dueDate') : undefined,
      url: `${path}?${type}Id=${id}`,
    });
    if (results.size >= limit) break;
  }
  return [...results.values()];
}
