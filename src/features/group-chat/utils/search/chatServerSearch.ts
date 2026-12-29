/**
 * Server-side message search: the request the search bar sends and the answer it reads.
 * The server scans the whole history (one conversation, or every conversation of the product).
 */
export type ChatSearchScope = 'conversation' | 'all';
export type ChatSearchKind = 'all' | 'messages' | 'files' | 'tasks';
export type ChatSearchSort = 'newest' | 'oldest';

export type ChatSearchFilters = {
  fromUserId: number | null;
  /** Only messages from the last N days; null for any time. */
  days: number | null;
  kind: ChatSearchKind;
  hasFile: boolean;
  hasTask: boolean;
  mentionsMe: boolean;
  sort: ChatSearchSort;
};

export const EMPTY_SEARCH_FILTERS: ChatSearchFilters = {
  fromUserId: null,
  days: null,
  kind: 'all',
  hasFile: false,
  hasTask: false,
  mentionsMe: false,
  sort: 'newest',
};

export const SEARCH_DAY_OPTIONS = [7, 30, 90] as const;

export type ChatSearchResult = {
  id: string;
  groupId: number;
  groupName: string;
  isGroup: boolean;
  userId: number;
  username: string;
  name?: string | null;
  surname?: string | null;
  avatarUrl?: string | null;
  message: string;
  sentAt: string;
  replyToMessageId?: number | null;
  kind: 'message' | 'file' | 'task';
};

export type ChatSearchCounts = { messages: number; files: number; tasks: number };

export type ChatSearchResponse = {
  total: number;
  counts: ChatSearchCounts;
  results: ChatSearchResult[];
};

export type ParsedSearchQuery = {
  text: string;
  fromUsername: string | null;
  hasFile: boolean;
  hasTask: boolean;
  before: string | null;
  after: string | null;
};

const FILE_WORDS = new Set(['dosya', 'file', 'files', 'dosyalar']);
const TASK_WORDS = new Set(['görev', 'gorev', 'task', 'tasks', 'görevler']);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Reads the shortcuts typed into the box (from:, has:dosya, before:, after:) and leaves the rest as text. */
export function parseSearchQuery(raw: string): ParsedSearchQuery {
  const parsed: ParsedSearchQuery = {
    text: '',
    fromUsername: null,
    hasFile: false,
    hasTask: false,
    before: null,
    after: null,
  };
  const words: string[] = [];
  for (const token of raw.split(/\s+/).filter(Boolean)) {
    const match = /^(from|kimden|has|before|after|önce|sonra):(.+)$/i.exec(token);
    if (!match) {
      words.push(token);
      continue;
    }
    const key = match[1].toLocaleLowerCase('tr');
    const value = match[2];
    if (key === 'from' || key === 'kimden') parsed.fromUsername = value.replace(/^@/, '');
    else if (key === 'has' && FILE_WORDS.has(value.toLocaleLowerCase('tr'))) parsed.hasFile = true;
    else if (key === 'has' && TASK_WORDS.has(value.toLocaleLowerCase('tr'))) parsed.hasTask = true;
    else if ((key === 'before' || key === 'önce') && DATE.test(value)) parsed.before = value;
    else if ((key === 'after' || key === 'sonra') && DATE.test(value)) parsed.after = value;
    else words.push(token);
  }
  parsed.text = words.join(' ');
  return parsed;
}

const isoDay = (date: Date) => {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

type BuildParams = {
  baseUrl: string;
  query: string;
  scope: ChatSearchScope;
  groupId: number | null;
  productId: number | null;
  filters: ChatSearchFilters;
  /** Resolves a typed from:username to a user id. */
  userIdFor: (username: string) => number | null;
  now?: Date;
};

/** The search URL, or null when nothing is asked yet (no text and no filter). */
export function buildSearchUrl({
  baseUrl,
  query,
  scope,
  groupId,
  productId,
  filters,
  userIdFor,
  now = new Date(),
}: BuildParams): string | null {
  const parsed = parseSearchQuery(query);
  const params = new URLSearchParams();
  if (scope === 'conversation') {
    if (!groupId) return null;
    params.set('groupId', String(groupId));
  } else {
    if (!productId) return null;
    params.set('productId', String(productId));
  }
  const fromUserId = filters.fromUserId ?? (parsed.fromUsername ? userIdFor(parsed.fromUsername) : null);
  const hasFile = filters.hasFile || parsed.hasFile;
  const hasTask = filters.hasTask || parsed.hasTask;
  let since: string | null = parsed.after;
  if (filters.days) {
    const start = new Date(now);
    start.setDate(start.getDate() - filters.days);
    since = isoDay(start);
  }
  const asked =
    parsed.text.trim().length > 0 ||
    fromUserId !== null ||
    hasFile ||
    hasTask ||
    filters.mentionsMe ||
    since !== null ||
    parsed.before !== null;
  if (!asked) return null;
  if (parsed.text.trim()) params.set('q', parsed.text.trim());
  if (fromUserId !== null) params.set('from', String(fromUserId));
  if (since) params.set('since', since);
  // The server's "until" includes that whole day; "before:" means strictly earlier.
  if (parsed.before) {
    const [year, month, day] = parsed.before.split('-').map(Number);
    params.set('until', isoDay(new Date(year, month - 1, day - 1)));
  }
  if (filters.mentionsMe) params.set('mentionsMe', 'true');
  if (hasFile) params.set('hasFile', 'true');
  if (hasTask) params.set('hasTask', 'true');
  if (filters.kind !== 'all') params.set('kind', filters.kind);
  if (filters.sort !== 'newest') params.set('sort', filters.sort);
  return `${baseUrl}/api/chat/search?${params.toString()}`;
}

export function countActiveFilters(filters: ChatSearchFilters): number {
  return [
    filters.fromUserId !== null,
    filters.days !== null,
    filters.kind !== 'all',
    filters.hasFile,
    filters.hasTask,
    filters.mentionsMe,
    filters.sort !== 'newest',
  ].filter(Boolean).length;
}
