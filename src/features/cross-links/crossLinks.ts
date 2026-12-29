import { parseTaskKeyParts, taskHref } from '../task-management/utils/taskKey';

// Links between modules: a chat message can become a task, and TaskRite links pasted into chat
// are recognised as task/ticket references so they render as preview cards instead of bare URLs.

export const TASK_TITLE_MAX = 120;

export type TaskDraft = { title: string; description: string };
export type TaskDraftState = { taskDraft: TaskDraft };

export type ChatMessageSource = {
  id: string;
  groupId: number;
  message: string;
  name?: string;
  surname?: string;
  username: string;
};

export function chatMessageHref(groupId: number, messageId: string): string {
  return `/crm/chat?groupId=${groupId}&messageId=${encodeURIComponent(messageId)}`;
}

const collapse = (value: string) => value.replace(/\s+/g, ' ').trim();

/** Title is the first non-empty line, cut on a word boundary; the full text is quoted in the description. */
export function taskDraftFromChatMessage(
  message: ChatMessageSource,
  options: { groupName?: string; origin?: string; tr: boolean },
): TaskDraft {
  const text = message.message.trim();
  const firstLine = collapse(text.split(/\r?\n/).find(line => line.trim()) ?? '');
  let title = firstLine;
  if (title.length > TASK_TITLE_MAX) {
    const cut = title.slice(0, TASK_TITLE_MAX - 1);
    const space = cut.lastIndexOf(' ');
    title = `${(space > TASK_TITLE_MAX / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
  }
  const author = collapse([message.name, message.surname].filter(Boolean).join(' ')) || message.username;
  const quoted = text
    .split(/\r?\n/)
    .map(line => `> ${line}`.trimEnd())
    .join('\n');
  const href = `${options.origin ?? ''}${chatMessageHref(message.groupId, message.id)}`;
  const where = options.groupName ? ` · ${collapse(options.groupName)}` : '';
  const source = options.tr
    ? `Kaynak: ${author}${where} — [sohbette aç](${href})`
    : `Source: ${author}${where} — [open in chat](${href})`;
  return { title, description: `${quoted}\n\n${source}` };
}

export function readTaskDraft(state: unknown): TaskDraft | null {
  const draft = (state as Partial<TaskDraftState> | null | undefined)?.taskDraft;
  if (!draft || typeof draft.title !== 'string' || typeof draft.description !== 'string') return null;
  return { title: draft.title.slice(0, TASK_TITLE_MAX), description: draft.description.slice(0, 20_000) };
}

export type InternalReference = { kind: 'task' | 'ticket'; id: number; productId?: number; href: string };

const positiveInt = (value: string | null | undefined) => {
  if (!value || !/^\d{1,10}$/.test(value)) return null;
  const parsed = Number(value);
  return parsed > 0 && Number.isSafeInteger(parsed) ? parsed : null;
};

const TASK_PAGE = '/crm/task/';

/** The decoded path segment; empty for a broken one such as "%zz", which decodeURIComponent refuses. */
function decodeSegment(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return '';
  }
}

/** The task or ticket a URL of this deployment points to; null for every other page. */
function referenceFromUrl({ pathname, searchParams }: URL): InternalReference | null {
  const productTask = pathname.match(/^\/crm\/products\/(\d+)\/tasks\/(\d+)\/?$/);
  if (productTask) {
    const productId = positiveInt(productTask[1]);
    const id = positiveInt(productTask[2]);
    return productId && id ? { kind: 'task', id, productId, href: taskHref(id, productId) } : null;
  }
  if (pathname.startsWith(TASK_PAGE)) {
    const key = pathname.slice(TASK_PAGE.length).replace(/\/$/, '');
    const parsed = parseTaskKeyParts(decodeSegment(key));
    return parsed && { kind: 'task', id: parsed.id, href: `${TASK_PAGE}${key}` };
  }
  if (/^\/crm\/(task-management|task-backlog)\/?$/.test(pathname)) {
    const id = positiveInt(searchParams.get('taskId') ?? searchParams.get('backlogTaskId'));
    return id ? { kind: 'task', id, href: `/crm/task-management?taskId=${id}` } : null;
  }
  if (pathname.startsWith('/crm/support-tickets')) {
    const id = positiveInt(pathname.match(/^\/crm\/support-tickets\/(\d+)\/?$/)?.[1] ?? searchParams.get('ticketId'));
    return id ? { kind: 'ticket', id, href: `/crm/support-tickets/${id}` } : null;
  }
  return null;
}

/**
 * Finds links to tasks and support tickets of this deployment in free text. Only same-origin URLs
 * (or root-relative paths) count, so an external site with a similar path is never treated as ours.
 */
export function findInternalReferences(text: string, origin: string, limit = 3): InternalReference[] {
  if (typeof text !== 'string' || !text.includes('/crm/')) return [];
  const found: InternalReference[] = [];
  const seen = new Set<string>();
  const candidates = text.match(/(?:https?:\/\/[^\s<>()]+|(?<![\w/])\/crm\/[^\s<>()]+)/g) ?? [];
  for (const raw of candidates) {
    let url: URL;
    try {
      url = new URL(raw.replace(/[.,;:!?)\]]+$/, ''), origin);
    } catch {
      continue;
    }
    if (url.origin !== origin) continue;
    const reference = referenceFromUrl(url);
    if (!reference) continue;
    const key = `${reference.kind}:${reference.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    found.push(reference);
    if (found.length >= limit) break;
  }
  return found;
}
