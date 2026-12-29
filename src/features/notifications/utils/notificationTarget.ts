import API_URLS from '@/config/apiConfig';
import type { Product } from '@/context/ProductContext';
import { taskHref } from '@/features/task-management/utils/taskKey';
import { authFetch } from '@/lib/api/apiClient';

export class NotificationTargetError extends Error {
  constructor(public reason: 'unavailable' | 'missingScope' | 'network') {
    super(reason);
  }
}
const unavailable = () => new NotificationTargetError('unavailable');

export type NotificationTarget = { productId: number | null; href: string };

/** Message ids are 32-bit on the server, and the history cursor asks for the id after the message. */
const MAX_MESSAGE_ID = 2_147_483_647;
const MAX_TICKET_KEY_LENGTH = 32;
const GONE_STATUSES = [403, 404, 410];

const id = (value: unknown) => (/^\d+$/.test(String(value)) && Number(value) > 0 ? Number(value) : null);
const parseUrl = (actionUrl: string) => new URL(actionUrl, 'https://taskrite.invalid');

export function notificationProductId(actionUrl?: string) {
  if (!actionUrl?.startsWith('/') || actionUrl.startsWith('//')) return null;
  const { pathname, searchParams } = parseUrl(actionUrl);
  return id(
    pathname.match(/^\/crm\/products\/(\d+)/)?.[1] ?? searchParams.get('productId') ?? searchParams.get('workspace'),
  );
}

/** Loads the record a link points to; the server decides whether the user may see it. */
async function fetchRecord(url: string) {
  try {
    const response = await authFetch(url);
    if (!response.ok)
      throw new NotificationTargetError(GONE_STATUSES.includes(response.status) ? 'unavailable' : 'network');
    return await response.json();
  } catch (error) {
    if (error instanceof NotificationTargetError) throw error;
    throw new NotificationTargetError('network');
  }
}

/** The task's own product wins; a link that names another one is not trusted. */
async function taskTarget(taskId: number, linkedProductId: number | null, products: Product[]) {
  const task = await fetchRecord(API_URLS.task(taskId));
  const productId = id(task.productId ?? task.ProductId);
  if (!productId || (linkedProductId && productId !== linkedProductId)) throw unavailable();
  if (!products.some(product => product.id === productId)) throw unavailable();
  return { productId, href: taskHref(taskId, productId) };
}

async function customerTicketTarget(productId: number, params: URLSearchParams) {
  const page = '/crm/customer-ticket-reporting';
  // Links carry the opaque reference code (legacy links a numeric id); the server resolves either.
  const ticketKey = (params.get('ticket') ?? '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
  if (!ticketKey) return { productId, href: page };
  if (ticketKey.length > MAX_TICKET_KEY_LENGTH) throw unavailable();
  const detail = await fetchRecord(API_URLS.customerDeskTicketByKey(productId, ticketKey));
  if (!id(detail?.id)) throw unavailable();
  return { productId, href: `${page}?ticket=${encodeURIComponent(ticketKey)}` };
}

async function supportTicketTarget(productId: number, ticketId: number) {
  await fetchRecord(API_URLS.supportTicket(productId, ticketId));
  return { productId, href: `/crm/support-tickets/${ticketId}?workspace=${productId}` };
}

async function calendarTarget(productId: number, eventId: number) {
  await fetchRecord(`${API_URLS.calendarEvent(eventId)}?productId=${productId}`);
  return { productId, href: `/crm/calendar?eventId=${eventId}&productId=${productId}` };
}

async function requireChatMessage(groupId: number, messageId: number | null): Promise<number> {
  if (!messageId || messageId >= MAX_MESSAGE_ID) throw unavailable();
  // The existing authorized keyset cursor seeks directly to old messages, without scanning history.
  const page = await fetchRecord(API_URLS.chatMessages(groupId, messageId + 1, 1));
  const found =
    Array.isArray(page.items) &&
    page.items.some(
      (item: Record<string, unknown>) =>
        Number(item.id ?? item.Id) === messageId && Number(item.groupId ?? item.GroupId) === groupId,
    );
  if (!found) throw unavailable();
  return messageId;
}

async function chatTarget(productId: number, groupId: number, params: URLSearchParams) {
  const list = await fetchRecord(API_URLS.chatGroups(productId));
  const groups = Array.isArray(list) ? list : list.groups;
  if (!Array.isArray(groups) || !groups.some(group => Number(group.id ?? group.Id ?? group.groupId) === groupId))
    throw unavailable();
  const href = `/crm/chat?groupId=${groupId}`;
  if (!params.has('messageId')) return { productId, href };
  const messageId = await requireChatMessage(groupId, id(params.get('messageId')));
  return { productId, href: `${href}&messageId=${messageId}` };
}

/** Resolve legacy links to server-authorized IDs. Never infer identity from a product name. */
export async function resolveNotificationTarget(actionUrl: string, products: Product[]): Promise<NotificationTarget> {
  if (!actionUrl.startsWith('/') || actionUrl.startsWith('//') || actionUrl.includes('\\')) throw unavailable();
  const { pathname, searchParams } = parseUrl(actionUrl);
  const productId = notificationProductId(actionUrl);

  const taskId = id(pathname.match(/^\/crm\/products\/\d+\/tasks\/(\d+)$/)?.[1] ?? searchParams.get('taskId'));
  if (taskId) return taskTarget(taskId, productId, products);
  if (pathname === '/crm/products' || pathname === '/product-management')
    return { productId: null, href: '/crm/products' };

  if (!productId) throw new NotificationTargetError('missingScope');
  if (!products.some(product => product.id === productId)) throw unavailable();
  if (pathname === '/crm/customer-ticket-reporting') return customerTicketTarget(productId, searchParams);
  if (pathname === '/crm/support-mail') throw unavailable();

  const ticketId = id(pathname.match(/^\/crm\/support-tickets\/(\d+)$/)?.[1] ?? searchParams.get('ticketId'));
  if (ticketId) return supportTicketTarget(productId, ticketId);
  const eventId = id(searchParams.get('eventId'));
  if (pathname === '/crm/calendar' && eventId) return calendarTarget(productId, eventId);
  const groupId = id(searchParams.get('groupId'));
  if (pathname === '/crm/chat' && groupId) return chatTarget(productId, groupId, searchParams);
  throw unavailable();
}
