/** Customer support desk of the signed-in staff. */
import API_URLS from '@/config/apiConfig';
import { authFetch } from '@/lib/api/apiClient';
import type {
  CustomerTicketStatus,
  CustomerTicketPriority,
  CustomerTicketCustomer,
  CustomerTicketSummary,
  CustomerTicketReport,
  CustomerDeskSummary,
  CustomerDeskTicketPage,
  CustomerDeskTicketDetail,
  CustomerDeskTicketQuery,
  CustomerFormPayload,
  CustomerTicketSettings,
  CustomerTicketAttachment,
  CustomerTicketAttachmentPolicy,
} from '../types';
import { attachmentForm, readAttachmentFile, readTicketResponse } from './ticketResponse';

const jsonHeaders = { 'Content-Type': 'application/json' };

export async function fetchCustomerTicketReport(
  productId: number,
  signal?: AbortSignal,
): Promise<CustomerTicketReport> {
  const response = await authFetch(API_URLS.customerTicketReport(productId), { signal });
  return readTicketResponse<CustomerTicketReport>(response);
}

export async function createCustomerTicketCustomer(
  productId: number,
  payload: {
    companyName: string;
    contactName: string;
    contactEmail: string;
    contactPhone?: string;
    notes?: string;
  },
) {
  const response = await authFetch(API_URLS.customerTicketCustomers(productId), {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  return readTicketResponse<{ customer: CustomerTicketCustomer; accessKey: string; portalAccessUrl: string }>(response);
}

export async function generateCustomerPortalLink(productId: number, customerId: number) {
  const response = await authFetch(API_URLS.customerTicketPortalLink(productId, customerId), {
    method: 'POST',
  });
  return readTicketResponse<{ customerId: number; accessKey: string }>(response);
}

export async function sendCustomerPortalLinkEmail(
  productId: number,
  customerId: number,
  payload: {
    portalUrl: string;
  },
) {
  const response = await authFetch(API_URLS.customerTicketPortalLinkEmail(productId, customerId), {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  return readTicketResponse<{ customerId: number; contactEmail: string; portalUrl: string; sentAtUtc: string }>(
    response,
  );
}

export async function sendOperationsCustomerTicketMessage(
  productId: number,
  ticketId: number,
  payload: {
    messageBody: string;
    status?: CustomerTicketStatus;
    attachmentKeys?: string[];
  },
) {
  const response = await authFetch(API_URLS.customerTicketMessages(productId, ticketId), {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  return readTicketResponse<CustomerTicketSummary>(response);
}

export async function updateOperationsCustomerTicket(
  productId: number,
  ticketId: number,
  payload: {
    status?: CustomerTicketStatus;
    priority?: CustomerTicketPriority;
  },
) {
  const response = await authFetch(API_URLS.customerTicketTicket(productId, ticketId), {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  return readTicketResponse<CustomerTicketSummary>(response);
}

function deskQueryString(query: CustomerDeskTicketQuery) {
  const params = new URLSearchParams();
  params.set('view', query.view);
  if (query.status) params.set('status', query.status);
  if (query.priority) params.set('priority', query.priority);
  if (query.customerId) params.set('customerId', String(query.customerId));
  if (query.search?.trim()) params.set('search', query.search.trim());
  if (query.sort) params.set('sort', query.sort);
  params.set('page', String(query.page ?? 1));
  params.set('pageSize', String(query.pageSize ?? 50));
  return params.toString();
}

export async function fetchCustomerDeskSummary(productId: number, signal?: AbortSignal): Promise<CustomerDeskSummary> {
  const response = await authFetch(API_URLS.customerDeskSummary(productId), { signal });
  return readTicketResponse<CustomerDeskSummary>(response);
}

export async function fetchCustomerDeskTickets(
  productId: number,
  query: CustomerDeskTicketQuery,
  signal?: AbortSignal,
): Promise<CustomerDeskTicketPage> {
  const response = await authFetch(`${API_URLS.customerDeskTickets(productId)}?${deskQueryString(query)}`, { signal });
  return readTicketResponse<CustomerDeskTicketPage>(response);
}

export async function fetchCustomerDeskTicket(
  productId: number,
  ticketId: number,
  signal?: AbortSignal,
): Promise<CustomerDeskTicketDetail> {
  const response = await authFetch(API_URLS.customerDeskTicket(productId, ticketId), { signal });
  return readTicketResponse<CustomerDeskTicketDetail>(response);
}

export async function fetchCustomerDeskCustomers(
  productId: number,
  search = '',
  signal?: AbortSignal,
): Promise<CustomerTicketCustomer[]> {
  const params = new URLSearchParams({ includeInactive: 'true' });
  if (search.trim()) params.set('search', search.trim());
  const response = await authFetch(`${API_URLS.customerDeskCustomers(productId)}?${params.toString()}`, { signal });
  return readTicketResponse<CustomerTicketCustomer[]>(response);
}

export async function assignCustomerTicket(productId: number, ticketId: number, assignedUserId: number | null) {
  const response = await authFetch(API_URLS.customerTicketAssignee(productId, ticketId), {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify({ assignedUserId }),
  });
  return readTicketResponse<CustomerDeskTicketDetail>(response);
}

export async function addCustomerTicketInternalNote(
  productId: number,
  ticketId: number,
  messageBody: string,
  attachmentKeys: string[] = [],
) {
  const response = await authFetch(API_URLS.customerTicketNotes(productId, ticketId), {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ messageBody, attachmentKeys }),
  });
  return readTicketResponse<CustomerDeskTicketDetail>(response);
}

export async function markCustomerTicketRead(productId: number, ticketId: number) {
  const response = await authFetch(API_URLS.customerTicketRead(productId, ticketId), { method: 'POST' });
  return readTicketResponse<CustomerDeskTicketDetail>(response);
}

export async function updateCustomerTicketCustomer(
  productId: number,
  customerId: number,
  payload: CustomerFormPayload,
) {
  const response = await authFetch(API_URLS.customerTicketCustomer(productId, customerId), {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  return readTicketResponse<CustomerTicketCustomer>(response);
}

export async function setCustomerTicketCustomerActive(productId: number, customerId: number, isActive: boolean) {
  const response = await authFetch(API_URLS.customerTicketCustomerStatus(productId, customerId), {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify({ isActive }),
  });
  return readTicketResponse<CustomerTicketCustomer>(response);
}

export async function fetchCustomerTicketSettings(productId: number, signal?: AbortSignal) {
  const response = await authFetch(API_URLS.customerTicketSettings(productId), { signal });
  return readTicketResponse<CustomerTicketSettings>(response);
}

export async function updateCustomerTicketSettings(productId: number, ticketPrefix: string) {
  const response = await authFetch(API_URLS.customerTicketSettings(productId), {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify({ ticketPrefix }),
  });
  return readTicketResponse<CustomerTicketSettings>(response);
}

export async function fetchCustomerDeskTicketByKey(
  productId: number,
  ticketKey: string,
  signal?: AbortSignal,
): Promise<CustomerDeskTicketDetail> {
  const response = await authFetch(API_URLS.customerDeskTicketByKey(productId, ticketKey), { signal });
  return readTicketResponse<CustomerDeskTicketDetail>(response);
}

export async function fetchDeskAttachmentPolicy(productId: number, signal?: AbortSignal) {
  return readTicketResponse<CustomerTicketAttachmentPolicy>(
    await authFetch(API_URLS.customerDeskAttachmentPolicy(productId), { signal }),
  );
}

export async function uploadDeskAttachment(productId: number, ticketId: number, file: File) {
  const response = await authFetch(API_URLS.customerDeskTicketAttachments(productId, ticketId), {
    method: 'POST',
    body: attachmentForm(file),
  });
  return readTicketResponse<CustomerTicketAttachment>(response);
}

export async function deleteDeskAttachment(productId: number, key: string) {
  await readTicketResponse<boolean>(
    await authFetch(API_URLS.customerDeskAttachment(productId, key), { method: 'DELETE' }),
  );
}

export async function downloadDeskAttachment(productId: number, key: string) {
  return readAttachmentFile(await authFetch(API_URLS.customerDeskAttachment(productId, key)));
}
