/**
 * Public customer portal. The access key in the URL is the only credential, so requests use plain `fetch`:
 * a staff session in the same browser must never be attached to them.
 */
import API_URLS from '@/config/apiConfig';
import type {
  CustomerTicketPriority,
  CustomerPortalTicket,
  CustomerTicketPortalSession,
  CustomerTicketAttachment,
  CustomerTicketAttachmentPolicy,
} from '../types';
import { attachmentForm, readAttachmentFile, readTicketResponse } from './ticketResponse';

const jsonHeaders = { 'Content-Type': 'application/json' };

export async function fetchCustomerPortalSession(accessKey: string): Promise<CustomerTicketPortalSession> {
  const response = await fetch(API_URLS.customerTicketPortalSession(accessKey));
  return readTicketResponse<CustomerTicketPortalSession>(response);
}

/** Full public conversation of one ticket (the session read carries only the latest messages per ticket). */
export async function fetchCustomerPortalTicket(
  accessKey: string,
  ticketKey: string,
  signal?: AbortSignal,
): Promise<CustomerPortalTicket> {
  const response = await fetch(API_URLS.customerTicketPortalTicket(accessKey, ticketKey), { signal });
  return readTicketResponse<CustomerPortalTicket>(response);
}

export async function createCustomerPortalTicket(
  accessKey: string,
  payload: {
    subject: string;
    description: string;
    priority: CustomerTicketPriority;
    attachmentKeys?: string[];
  },
) {
  const response = await fetch(API_URLS.customerTicketPortalTickets(accessKey), {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  return readTicketResponse<CustomerPortalTicket>(response);
}

export async function sendCustomerPortalMessage(
  accessKey: string,
  ticketKey: string,
  payload: { messageBody: string; attachmentKeys?: string[] },
) {
  const response = await fetch(API_URLS.customerTicketPortalMessages(accessKey, ticketKey), {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(payload),
  });
  return readTicketResponse<CustomerPortalTicket>(response);
}

export async function resolveCustomerPortalTicket(accessKey: string, ticketKey: string) {
  const response = await fetch(API_URLS.customerTicketPortalResolve(accessKey, ticketKey), { method: 'POST' });
  return readTicketResponse<CustomerPortalTicket>(response);
}

export async function reopenCustomerPortalTicket(accessKey: string, ticketKey: string) {
  const response = await fetch(API_URLS.customerTicketPortalReopen(accessKey, ticketKey), { method: 'POST' });
  return readTicketResponse<CustomerPortalTicket>(response);
}

export async function fetchPortalAttachmentPolicy(accessKey: string) {
  return readTicketResponse<CustomerTicketAttachmentPolicy>(
    await fetch(API_URLS.customerPortalAttachmentPolicy(accessKey)),
  );
}

export async function uploadPortalAttachment(accessKey: string, file: File, ticketKey?: string) {
  const response = await fetch(API_URLS.customerPortalAttachments(accessKey, ticketKey), {
    method: 'POST',
    body: attachmentForm(file),
  });
  return readTicketResponse<CustomerTicketAttachment>(response);
}

export async function deletePortalAttachment(accessKey: string, key: string) {
  await readTicketResponse<boolean>(
    await fetch(API_URLS.customerPortalAttachment(accessKey, key), { method: 'DELETE' }),
  );
}

export async function downloadPortalAttachment(accessKey: string, key: string) {
  return readAttachmentFile(await fetch(API_URLS.customerPortalAttachment(accessKey, key)));
}
