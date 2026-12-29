export type CustomerTicketStatus = 'open' | 'waiting-on-operations' | 'waiting-on-customer' | 'resolved' | 'closed';

export type CustomerTicketPriority = 'low' | 'medium' | 'high' | 'critical';

export type CustomerMessageSenderType = 'customer' | 'operations' | 'system';

export interface CustomerTicketCustomer {
  id: number;
  productId: number;
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string | null;
  notes?: string | null;
  accessKeyHash?: string | null;
  isActive: boolean;
  openTicketCount: number;
  totalTicketCount: number;
  lastMessageAt?: string | null;
  portalAccessUrl?: string | null;
  createdAt: string;
}

export interface CustomerTicketMessage {
  id: number;
  ticketId: number;
  senderType: CustomerMessageSenderType;
  senderName: string;
  senderEmail?: string | null;
  messageBody: string;
  createdAt: string;
}

export interface CustomerTicketSummary {
  id: number;
  /** The change was saved, but the e-mail that tells the customer about it could not be sent. */
  emailDeliveryFailed?: boolean;
  /** Customer-facing opaque reference such as CT-7KQ2-M9XD. Never show the numeric id to customers. */
  reference?: string | null;
  customerId: number;
  subject: string;
  description: string;
  status: CustomerTicketStatus;
  priority: CustomerTicketPriority;
  lastMessageAt?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  unreadForOperationsCount?: number;
  unreadForCustomerCount?: number;
  messageCount?: number;
  messages: CustomerTicketMessage[];
}

/** Customer-facing portal contract: no sequential ids, tickets are keyed by their reference code. */
export interface CustomerPortalMessage {
  key: string;
  senderType: CustomerMessageSenderType;
  senderName: string;
  messageBody: string;
  createdAt: string;
  attachments?: CustomerTicketAttachment[];
}

export interface CustomerPortalTicket {
  key: string;
  reference?: string | null;
  subject: string;
  description: string;
  status: CustomerTicketStatus;
  priority: CustomerTicketPriority;
  createdAt: string;
  updatedAt?: string | null;
  lastMessageAt?: string | null;
  messageCount: number;
  messages: CustomerPortalMessage[];
}

export interface CustomerTicketPortalSession {
  customer: { companyName: string; contactName: string; contactEmail: string };
  tickets: CustomerPortalTicket[];
}

export interface CustomerTicketReport {
  totals: {
    totalCustomers: number;
    activeCustomers: number;
    openTickets: number;
    waitingOnOperations: number;
    waitingOnCustomer: number;
    resolvedTickets: number;
  };
  customers: CustomerTicketCustomer[];
  tickets: CustomerTicketSummary[];
}

export const CUSTOMER_TICKET_STATUSES: CustomerTicketStatus[] = [
  'open',
  'waiting-on-operations',
  'waiting-on-customer',
  'resolved',
  'closed',
];

export const CUSTOMER_TICKET_PRIORITIES: CustomerTicketPriority[] = ['low', 'medium', 'high', 'critical'];

export const CUSTOMER_TICKET_LIMITS = {
  subject: 200,
  body: 8000,
  companyName: 200,
  contactName: 150,
  email: 254,
  phone: 40,
  notes: 2000,
} as const;

export type CustomerDeskView =
  'open' | 'mine' | 'unassigned' | 'needs-reply' | 'waiting-on-customer' | 'resolved' | 'all';

export type CustomerDeskSort = 'recent' | 'oldest' | 'priority';

export interface CustomerDeskSummary {
  open: number;
  all: number;
  mine: number;
  unassigned: number;
  needsReply: number;
  waitingOnCustomer: number;
  resolved: number;
  unread: number;
  criticalOpen: number;
  customers: number;
  activeCustomers: number;
}

export interface CustomerDeskTicketListItem {
  id: number;
  reference?: string | null;
  customerId: number;
  companyName: string;
  contactName: string;
  subject: string;
  preview: string;
  status: CustomerTicketStatus;
  priority: CustomerTicketPriority;
  assignedUserId?: number | null;
  createdAt: string;
  updatedAt?: string | null;
  lastMessageAt?: string | null;
  lastSenderType?: CustomerMessageSenderType | null;
  unreadForOperationsCount: number;
  messageCount: number;
}

export interface CustomerDeskTicketPage {
  items: CustomerDeskTicketListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CustomerDeskMessage extends CustomerTicketMessage {
  isInternal: boolean;
  attachments?: CustomerTicketAttachment[];
}

export interface CustomerDeskTicketDetail {
  id: number;
  reference?: string | null;
  customerId: number;
  subject: string;
  description: string;
  status: CustomerTicketStatus;
  priority: CustomerTicketPriority;
  assignedUserId?: number | null;
  assignedAt?: string | null;
  createdAt: string;
  updatedAt?: string | null;
  lastMessageAt?: string | null;
  unreadForOperationsCount: number;
  unreadForCustomerCount: number;
  customer?: CustomerTicketCustomer | null;
  messages: CustomerDeskMessage[];
}

export interface CustomerDeskTicketQuery {
  view: CustomerDeskView;
  status?: CustomerTicketStatus | '';
  priority?: CustomerTicketPriority | '';
  customerId?: number | null;
  search?: string;
  sort?: CustomerDeskSort;
  page?: number;
  pageSize?: number;
}

export interface CustomerFormPayload {
  companyName: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  notes?: string;
}

export interface CustomerTicketSettings {
  ticketPrefix: string;
  sampleReference: string;
  isConfigurable: boolean;
}

export const TICKET_PREFIX_PATTERN = /^[A-Z0-9]{2,10}$/;

export interface CustomerTicketAttachment {
  key: string;
  name: string;
  mimeType: string;
  size: number;
  isInternal?: boolean;
  uploadedByType: 'customer' | 'operations' | string;
  createdAt: string;
}

export interface CustomerTicketAttachmentPolicy {
  maxFileBytes: number;
  remainingStorageBytes?: number | null;
  maxFilesPerMessage: number;
  allowedExtensions: string[];
}

export type Theme = 'light' | 'dark';
