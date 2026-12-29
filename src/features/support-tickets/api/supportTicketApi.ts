import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import { ensureApiSuccess } from '@/lib/api/apiErrors';
import type {
  CdnFile,
  Department,
  DepartmentUser,
  SupportQueueSummary,
  SupportTicket,
  TicketHistoryEntry,
  TicketScope,
  TicketSortKey,
} from '../types';
import {
  normalizeDepartment,
  normalizeDepartmentUser,
  normalizeFollowers,
  normalizeQueueSummary,
  normalizeSupportTicketDetail,
  normalizeSupportTicketListItem,
  type DepartmentIdResolver,
  type DepartmentNameResolver,
  type RequesterHistory,
  type RequesterTicketSummary,
  type TicketFollowers,
  type WireTicket,
} from './supportTicketAdapters';

export {
  normalizeDepartmentUser,
  normalizeSupportTicketDetail,
  normalizeSupportTicketListItem,
  normalizeTicketSla,
} from './supportTicketAdapters';
export type { RequesterHistory, RequesterTicketSummary, TicketFollowers } from './supportTicketAdapters';

export type UserDepartmentResult = {
  departmentId: number | null;
  departmentName: string;
};

export type TicketQueueResult = {
  tickets: SupportTicket[];
  totalCount: number;
  totalCountKnown: boolean;
  summary: SupportQueueSummary | null;
};

export type ConvertTicketToTaskPayload = {
  title: string;
  description: string;
  priority: string;
  dueDate: string | null;
  storyPoints: number | null;
  assignee?: string;
  assigneeId?: number;
  productColumnId?: number;
  sprintId?: number;
  tags: string[];
};

function jsonHeaders(idempotencyKey?: string): Record<string, string> {
  return { 'Content-Type': 'application/json', ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) };
}

function readJsonOrNull(response: Response) {
  return response.json().catch(() => null);
}

export async function fetchProductDepartments(productId: number, signal?: AbortSignal): Promise<Department[]> {
  const response = await authFetch(API_URLS.productDepartments(productId), { signal });
  await ensureApiSuccess(response, 'support.manage');
  const data = await response.json();
  const departments = Array.isArray(data?.departments) ? data.departments : Array.isArray(data) ? data : [];
  return departments.map(normalizeDepartment);
}

export async function fetchCurrentUserDepartment(productId: number): Promise<UserDepartmentResult> {
  const response = await authFetch(API_URLS.supportTicketUserDepartment(productId));
  if (!response.ok) return { departmentId: null, departmentName: '' };
  const data = await response.json();
  if (!data.found) return { departmentId: null, departmentName: '' };
  return {
    departmentId: data.departmentId !== undefined && data.departmentId !== null ? Number(data.departmentId) : null,
    departmentName: data.department || '',
  };
}

type TicketQueueQuery = {
  page: number;
  pageSize: number;
  scope: TicketScope;
  statuses: readonly SupportTicket['status'][];
  priority: string;
  search: string;
  sort: TicketSortKey;
};

export function buildSupportTicketQueueQuery({
  page,
  pageSize,
  scope,
  statuses,
  priority,
  search,
  sort,
}: TicketQueueQuery): string {
  const params = new URLSearchParams();
  params.set('page', String(Math.max(1, page)));
  params.set('pageSize', String(Math.max(1, pageSize)));
  params.set('scope', scope);
  statuses.forEach(status => params.append('status', status));
  if (priority && priority !== 'all') params.set('priority', priority);
  const trimmedSearch = search.trim();
  if (trimmedSearch) params.set('search', trimmedSearch);
  params.set('sort', sort);
  return params.toString();
}

export async function fetchSupportTicketQueue(
  productId: number,
  queryString: string,
  getDepartmentNameById: DepartmentNameResolver,
  signal?: AbortSignal,
): Promise<TicketQueueResult> {
  const url = API_URLS.supportTicketsAll(productId);
  const response = await authFetch(`${url}?${queryString}`, { signal });
  await ensureApiSuccess(response, 'support.manage');
  const data = await response.json();
  const items = data.tickets || data || [];
  const reportedTotal = data.totalCount ?? data.TotalCount ?? data.total_count;
  return {
    summary: normalizeQueueSummary(data.summary),
    totalCount: Number(reportedTotal ?? 0) || 0,
    totalCountKnown: reportedTotal != null && Number.isFinite(Number(reportedTotal)),
    tickets: (items as WireTicket[]).map(ticket =>
      normalizeSupportTicketListItem(ticket, productId, getDepartmentNameById),
    ),
  };
}

export async function createSupportTicket(
  productId: number,
  payload: {
    title: string;
    description: string;
    priority: string;
    toDepartment: number;
  },
  idempotencyKey?: string,
) {
  const response = await authFetch(API_URLS.supportTickets(productId), {
    method: 'POST',
    headers: jsonHeaders(idempotencyKey),
    body: JSON.stringify(payload),
  });
  const data = await readJsonOrNull(response);
  await ensureApiSuccess(response, 'support.manage');
  return data;
}

export async function addSupportTicketResponse(
  productId: number,
  ticketId: number,
  content: string,
  signal?: AbortSignal,
  idempotencyKey?: string,
) {
  const response = await authFetch(API_URLS.supportTicketResponses(productId, ticketId), {
    method: 'POST',
    headers: jsonHeaders(idempotencyKey),
    body: JSON.stringify({ content }),
    ...(signal ? { signal } : {}),
  });
  await ensureApiSuccess(response, 'support.manage');
  if (idempotencyKey) {
    const receipt = await readJsonOrNull(response);
    if (!Number.isSafeInteger(receipt?.id) || receipt.id <= 0) throw new Error('Support reply receipt unavailable');
  }
}

export async function convertSupportTicketToTask(
  productId: number,
  ticketId: number,
  payload: ConvertTicketToTaskPayload,
) {
  const response = await authFetch(API_URLS.supportTicketConvertToTask(productId, ticketId), {
    method: 'POST',
    headers: jsonHeaders(),
    body: JSON.stringify(payload),
  });
  await ensureApiSuccess(response, 'support.manage');
  const data = (await readJsonOrNull(response)) as { task?: { id?: number; title?: string } } | null;
  const id = Number(data?.task?.id);
  return Number.isSafeInteger(id) && id > 0 ? { id, title: String(data?.task?.title ?? payload.title) } : null;
}

export async function updateSupportTicket(
  productId: number,
  ticketId: number,
  payload: {
    status: string;
    assignedTo?: number | null;
    priority?: SupportTicket['priority'];
  },
) {
  const response = await authFetch(API_URLS.supportTicket(productId, ticketId), {
    method: 'PUT',
    headers: jsonHeaders(),
    body: JSON.stringify(payload),
  });
  await ensureApiSuccess(response, 'support.manage');
}

export async function fetchDepartmentUsers(productId: number, departmentId: number): Promise<DepartmentUser[]> {
  const response = await authFetch(API_URLS.productDepartmentUsers(productId, departmentId));
  await ensureApiSuccess(response, 'support.manage');
  const data = await response.json();
  const users = Array.isArray(data?.users) ? data.users : Array.isArray(data) ? data : [];
  return users.map(normalizeDepartmentUser).filter((item: DepartmentUser) => item.userId > 0);
}

export async function fetchSupportTicketDetail(
  productId: number,
  ticketId: number,
  getDepartmentIdFromValue: DepartmentIdResolver,
  getDepartmentNameById: DepartmentNameResolver,
): Promise<SupportTicket> {
  const response = await authFetch(API_URLS.supportTicket(productId, ticketId));
  await ensureApiSuccess(response, 'support.manage');
  const data = await response.json();
  const raw = data?.ticket;
  if (Number(raw?.id) !== ticketId || (raw?.productId != null && Number(raw.productId) !== productId)) {
    throw Object.assign(new Error('Ticket not found in workspace'), { status: 404 });
  }
  const ticket = normalizeSupportTicketDetail(data, productId, getDepartmentIdFromValue, getDepartmentNameById);
  return response.headers?.get('Support-Reply-Idempotency') === 'v1'
    ? { ...ticket, replyReceiptsEnabled: true }
    : ticket;
}

export async function fetchSupportTicketHistory(productId: number, ticketId: number): Promise<TicketHistoryEntry[]> {
  const response = await authFetch(API_URLS.supportTicketHistory(productId, ticketId));
  if (!response.ok) return [];
  const data = await response.json();
  return Array.isArray(data?.history) ? data.history : [];
}

export async function fetchTicketCdnFiles(productId: number, ticketId: number): Promise<CdnFile[]> {
  const response = await authFetch(API_URLS.cdnFiles(productId, 'tickets', ticketId));
  await ensureApiSuccess(response, 'support.manage');
  return response.json();
}

export async function uploadTicketCdnFile(
  productId: number,
  ticketId: number,
  file: File,
  options?: { requestId?: string; signal?: AbortSignal },
): Promise<CdnFile> {
  const formData = new FormData();
  formData.append('file', file);
  const response = await authFetch(API_URLS.cdnUpload(productId, 'tickets', ticketId), {
    method: 'POST',
    body: formData,
    ...(options?.requestId ? { headers: { 'Idempotency-Key': options.requestId } } : {}),
    ...(options?.signal ? { signal: options.signal } : {}),
  });
  await ensureApiSuccess(response, 'support.manage');
  return response.json();
}

export async function deleteCdnFile(productId: number, fileId: number) {
  const response = await authFetch(API_URLS.cdnFileDelete(fileId, productId), { method: 'DELETE' });
  await ensureApiSuccess(response, 'support.manage');
}

export async function downloadCdnFile(fileId: number): Promise<Blob> {
  const response = await authFetch(API_URLS.cdnFileServe(fileId));
  await ensureApiSuccess(response, 'support.manage');
  return response.blob();
}

/** Other requests by the same requester that the current user can also read. */
export async function fetchRequesterHistory(
  productId: number,
  ticketId: number,
  signal?: AbortSignal,
): Promise<RequesterHistory> {
  const response = await authFetch(`${API_URLS.supportTicket(productId, ticketId)}/requester-history`, { signal });
  await ensureApiSuccess(response, 'support.manage');
  const data = await response.json();
  return {
    requesterId: Number(data?.requesterId) || 0,
    totalCount: Number(data?.totalCount) || 0,
    openCount: Number(data?.openCount) || 0,
    recent: (Array.isArray(data?.recent) ? (data.recent as Array<Partial<RequesterTicketSummary>>) : [])
      .map(item => ({
        id: Number(item.id),
        title: String(item.title ?? ''),
        status: item.status as RequesterTicketSummary['status'],
        priority: item.priority as RequesterTicketSummary['priority'],
        createdAt: String(item.createdAt ?? ''),
      }))
      .filter((item: RequesterTicketSummary) => item.id > 0),
  };
}

export async function fetchTicketFollowers(
  productId: number,
  ticketId: number,
  signal?: AbortSignal,
): Promise<TicketFollowers> {
  const response = await authFetch(`${API_URLS.supportTicket(productId, ticketId)}/followers`, { signal });
  // An API without the followers endpoint means the feature is simply not there yet.
  if (response.status === 404 || response.status === 503)
    return { available: false, isFollowing: false, followers: [] };
  await ensureApiSuccess(response, 'support.manage');
  return normalizeFollowers(await response.json());
}

export async function setTicketFollowing(
  productId: number,
  ticketId: number,
  following: boolean,
): Promise<TicketFollowers> {
  const response = await authFetch(`${API_URLS.supportTicket(productId, ticketId)}/followers/me`, {
    method: following ? 'PUT' : 'DELETE',
  });
  await ensureApiSuccess(response, 'support.manage');
  return normalizeFollowers(await response.json());
}
