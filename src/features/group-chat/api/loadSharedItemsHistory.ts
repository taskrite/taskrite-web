import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type {
  ChatMessage,
  ConversationSharedItemsResponse,
  SharedConversationTask,
  SharedConversationTicket,
  SupportTicket,
  Task,
} from '../types';
import { displayNameOf } from '../utils/chatUserUtils';
import { parseEmbedMessage } from '../utils/messages/messageFormatting';

type HistoryPage = { items: ChatMessage[]; hasMore: boolean; oldestMessageId?: number | null };
type ReadPage = (groupId: number, before?: number | null, size?: number, signal?: AbortSignal) => Promise<HistoryPage>;
type Shares = { tasks: Map<number, SharedConversationTask>; tickets: Map<number, SharedConversationTicket> };

const PAGE_SIZE = 100;
const MAX_PARALLEL_REQUESTS = 4;

const throwIfCancelled = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
};

const sharedTime = (share: { sharedAt: string }) => parseBusinessTimestamp(share.sharedAt).getTime();
const latestFirst = (left: { sharedAt: string }, right: { sharedAt: string }) => sharedTime(right) - sharedTime(left);

/** Somebody without access to a record gets 403 or 404; the record is then left out of the list. */
const isWithheld = (response: Response) => response.status === 403 || response.status === 404;

function keepLatest<T extends { sharedAt: string }>(shares: Map<number, T>, id: number, share: T) {
  const known = shares.get(id);
  if (!known || sharedTime(share) > sharedTime(known)) shares.set(id, share);
}

/** A hand-typed share can carry anything as its id. */
const isRecordId = (id: unknown): id is number => Number.isSafeInteger(id) && Number(id) > 0;

function collectShare({ tasks, tickets }: Shares, message: ChatMessage) {
  const embed = parseEmbedMessage(message.message);
  const shareInfo = {
    sharedAt: message.sentAt,
    sharedByUsername: message.username,
    sharedByName: displayNameOf(message),
    sharedMessageId: Number(message.id),
  };
  if (embed?.type === 'task' && isRecordId(embed.task.taskId))
    keepLatest(tasks, embed.task.taskId, { ...embed.task, ...shareInfo });
  if (embed?.type === 'support_ticket' && isRecordId(embed.ticket.id))
    keepLatest(tickets, embed.ticket.id, { ...embed.ticket, ...shareInfo });
}

/** Reads the whole history and keeps the latest share of every task and ticket. */
async function collectShares(groupId: number, readPage: ReadPage, signal?: AbortSignal): Promise<Shares> {
  const shares: Shares = { tasks: new Map(), tickets: new Map() };
  let before: number | null = null;
  for (;;) {
    throwIfCancelled(signal);
    const page = await readPage(groupId, before, PAGE_SIZE, signal);
    throwIfCancelled(signal);
    for (const message of page.items) collectShare(shares, message);
    if (!page.hasMore) return shares;
    const next = Number(page.oldestMessageId);
    // Refuse a truncated/repeated cursor instead of presenting a partial list as complete.
    if (!Number.isFinite(next) || next <= 0 || (before !== null && next >= before))
      throw new Error('History could not be verified');
    before = next;
  }
}

/** The task as the server shows it to this user, or null without access. */
async function loadSharedTask(
  share: SharedConversationTask,
  signal: AbortSignal,
): Promise<SharedConversationTask | null> {
  const response = await authFetch(API_URLS.chatTask(share.taskId), { signal });
  throwIfCancelled(signal);
  if (isWithheld(response)) return null;
  await ensureApiSuccess(response, 'message.send');
  const task: Task = await response.json();
  throwIfCancelled(signal);
  if (task.taskId !== share.taskId) throw new Error('Shared task could not be verified');
  return { ...share, ...task };
}

/** The ticket as the server shows it to this user, or null without access or when it belongs to another product. */
async function loadSharedTicket(
  share: SharedConversationTicket,
  productId: number,
  signal: AbortSignal,
): Promise<SharedConversationTicket | null> {
  const response = await authFetch(API_URLS.supportTicket(productId, share.id), { signal, cache: 'no-store' });
  if (isWithheld(response)) return null;
  await ensureApiSuccess(response, 'message.send');
  const { ticket } = (await response.json()) as { ticket?: SupportTicket & { productId?: number } };
  throwIfCancelled(signal);
  if (!ticket || Number(ticket.id) !== share.id) return null;
  if (ticket.productId != null && Number(ticket.productId) !== productId) return null;
  const { sharedAt, sharedByName, sharedByUsername, sharedMessageId } = share;
  return { ...ticket, sharedAt, sharedByName, sharedByUsername, sharedMessageId };
}

/** Runs the jobs in order, a few at a time. The first failure or a cancellation stops all of them. */
async function runBounded(jobs: Array<(signal: AbortSignal) => Promise<void>>, signal?: AbortSignal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) abort();
  let next = 0;
  const worker = async () => {
    try {
      while (next < jobs.length) {
        throwIfCancelled(controller.signal);
        await jobs[next++](controller.signal);
      }
    } catch (error) {
      abort();
      throw error;
    }
  };
  try {
    await Promise.all(Array.from({ length: Math.min(MAX_PARALLEL_REQUESTS, jobs.length) }, worker));
  } finally {
    signal?.removeEventListener('abort', abort);
  }
}

/**
 * Every task and ticket shared in the conversation, latest share first, as the server shows them to this user now.
 * Nothing is cached, and tickets are only loaded within a product.
 */
export async function loadSharedItemsHistory(
  groupId: number,
  readPage: ReadPage,
  restricted: boolean,
  signal?: AbortSignal,
  productId?: number,
): Promise<ConversationSharedItemsResponse> {
  const shares = await collectShares(groupId, readPage, signal);
  const taskShares = restricted ? [] : [...shares.tasks.values()];
  const tasks: Array<SharedConversationTask | null> = new Array(taskShares.length).fill(null);
  const tickets: SharedConversationTicket[] = [];

  const taskJobs = taskShares.map((share, index) => async (jobSignal: AbortSignal) => {
    tasks[index] = await loadSharedTask(share, jobSignal);
  });
  const ticketJobs = productId
    ? [...shares.tickets.values()].map(share => async (jobSignal: AbortSignal) => {
        const ticket = await loadSharedTicket(share, productId, jobSignal);
        if (ticket) tickets.push(ticket);
      })
    : [];
  await runBounded([...taskJobs, ...ticketJobs], signal);
  throwIfCancelled(signal);
  return {
    tasks: tasks.filter(task => task !== null).sort(latestFirst),
    tickets: tickets.sort(latestFirst),
  };
}
