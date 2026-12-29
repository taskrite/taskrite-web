import { field, int, text } from '@/lib/api/payload';
import { getProfileImageValue } from '@/lib/images/profileImageUrl';
import type {
  Department,
  DepartmentUser,
  LinkedTask,
  SupportQueueSummary,
  SupportTicket,
  TicketResponse,
  TicketSla,
} from '../types';
import { isTerminalTicket } from '../utils/ticketDisplay';

// Shapes of the ticket payloads the API sends (camelCase). Values are passed through as the server typed them;
// the normalizers below only fill gaps and resolve department names.
// Person and response payloads also carry avatar and origin fields under several legacy spellings.
type WirePerson = { id?: number; name?: string; department?: string; [key: string]: unknown } | null | undefined;
export type WireTicket = {
  id: number | string;
  title: string;
  description?: string | null;
  status: SupportTicket['status'];
  priority: SupportTicket['priority'];
  fromDepartmentId?: number | null;
  toDepartmentId?: number | null;
  fromDepartment?: unknown;
  toDepartment?: unknown;
  createdBy?: WirePerson;
  assignedTo?: { id: number; name: string; [key: string]: unknown } | null;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
  responseCount?: number | string;
  ResponseCount?: number | string;
  attachmentCount?: number | string;
  AttachmentCount?: number | string;
  sla?: TicketSla;
  linkedTasks?: WireLinkedTask[];
};
type WireResponse = {
  id: number;
  content: string;
  author?: WirePerson;
  createdAt: string;
  isAutomated?: boolean;
  IsAutomated?: boolean;
  [key: string]: unknown;
};
type WireAttachment = { id: number | string; name: string; url?: string; size?: string };
type WireLinkedTask = {
  id: number;
  title?: string;
  priority?: string;
  assignee?: string;
  status?: string | null;
  Status?: string | null;
  productColumnId?: number | null;
  createdAt?: string;
};
export type WireTicketDetail = {
  ticket: WireTicket;
  responses?: WireResponse[];
  attachments?: WireAttachment[];
  linkedTasks?: WireLinkedTask[];
};

export function normalizeTicketSla(sla: TicketSla | undefined, status: string): TicketSla | undefined {
  if (!sla) return undefined;
  return {
    ...sla,
    isActiveRisk: !isTerminalTicket(status) && ['at-risk', 'breached'].includes(sla.status),
    isHistoricalBreach:
      isTerminalTicket(status) && (sla.status === 'breached' || sla.firstResponseBreached || sla.resolutionBreached),
  };
}
const SUMMARY_COUNTS = [
  'totalCount',
  'open',
  'awaitingResponse',
  'slaAtRisk',
  'resolvedToday',
  'assignedToMe',
  'unassigned',
];
const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;

/** Key figures are shown only when every count is valid; a partial summary would mislead. */
export function normalizeQueueSummary(raw: unknown): SupportQueueSummary | null {
  if (!raw || typeof raw !== 'object') return null;
  const value = raw as Record<string, unknown>;
  if (!SUMMARY_COUNTS.every(key => isCount(value[key]))) return null;
  if (value.unverifiableSla !== undefined && !isCount(value.unverifiableSla)) return null;
  return value as unknown as SupportQueueSummary;
}

export type DepartmentNameResolver = (departmentId?: number | null, fallback?: string) => string;
export type DepartmentIdResolver = (value: unknown, fallbackName?: string) => number | null;

export function normalizeDepartment(item: unknown): Department {
  return {
    id: int(item, 'id', 'ID', 'Id'),
    name: text(item, ['name', 'Name']),
    description: text(item, ['description', 'Description']),
  };
}

function getNullableString(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null;
}

function normalizeAvatarUrl(item: unknown): string | null {
  return getProfileImageValue(item) ?? getNullableString(field(item, 'photoUrl', 'PhotoUrl')) ?? null;
}

function normalizeProfileImageUrl(item: unknown): string | null {
  return getNullableString(field(item, 'profileImageUrl', 'ProfileImageUrl')) ?? null;
}

/** Payload keys that may tell who wrote a response, in priority order. */
export const RESPONSE_ORIGIN_KEYS = [
  'origin',
  'Origin',
  'responseOrigin',
  'ResponseOrigin',
  'sourceType',
  'SourceType',
  'createdByType',
  'CreatedByType',
];
const ORIGIN_BY_LABEL = new Map<string, TicketResponse['origin']>([
  ['human', 'human'],
  ['user', 'human'],
  ['department-user', 'human'],
  ['automation', 'automation'],
  ['workflow', 'automation'],
  ['workflow-automation', 'automation'],
  ['system', 'system'],
  ['system-event', 'system'],
]);

/** Maps an origin label to the origin; responses from before origins existed only carry an automation flag. */
export function responseOriginFrom(label: string | null, response: unknown): TicketResponse['origin'] {
  const normalized = (label ?? '')
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, '-');
  const known = ORIGIN_BY_LABEL.get(normalized);
  if (known) return known;
  return field(response, 'isAutomated') === true || field(response, 'IsAutomated') === true ? 'legacy' : 'human';
}

function normalizeResponseDepartment(resp: unknown): string {
  return (
    getNullableString(
      field(field(resp, 'author'), 'department', 'Department') ??
        field(
          resp,
          'authorDepartment',
          'AuthorDepartment',
          'department',
          'Department',
          'departmentName',
          'DepartmentName',
        ),
    ) ?? ''
  );
}

export function normalizeDepartmentUser(item: unknown): DepartmentUser {
  const userId = Number(field(item, 'userId', 'UserId', 'User_ID', 'id', 'ID') ?? 0);
  const firstName = text(item, ['name', 'Name', 'userName', 'UserName']);
  const lastName = text(item, ['surname', 'Surname', 'surName', 'SurName']);
  const email = text(item, ['email', 'Email']);
  const name = `${firstName} ${lastName}`.trim() || email || `User #${userId}`;
  return {
    id: Number(field(item, 'id', 'ID', 'Id') ?? userId),
    userId,
    name,
    email,
    role: text(item, ['role', 'Role'], 'member'),
    avatarUrl: normalizeAvatarUrl(item),
    profileImageUrl: normalizeProfileImageUrl(item),
  };
}

const avatarFields = (person: unknown) => ({
  avatarUrl: normalizeAvatarUrl(person),
  profileImageUrl: normalizeProfileImageUrl(person),
});

function normalizeAuthor(person: WirePerson, department: string) {
  return { id: person?.id || 0, name: person?.name || 'Unknown', department, ...avatarFields(person) };
}

function normalizeAssignee(person: WireTicket['assignedTo']): SupportTicket['assignedTo'] {
  return person ? { id: person.id, name: person.name, ...avatarFields(person) } : undefined;
}

function normalizeResponse(response: WireResponse): TicketResponse {
  return {
    id: response.id,
    content: response.content,
    author: normalizeAuthor(response.author, normalizeResponseDepartment(response)),
    createdAt: response.createdAt,
    attachments: [],
    isAutomated: response.isAutomated ?? response.IsAutomated,
    origin: responseOriginFrom(getNullableString(field(response, ...RESPONSE_ORIGIN_KEYS)), response),
  };
}

function normalizeLinkedTask(task: WireLinkedTask): LinkedTask {
  return {
    id: task.id,
    title: task.title || `Task #${task.id}`,
    priority: task.priority,
    assignee: task.assignee,
    status: task.status ?? task.Status ?? null,
    productColumnId: task.productColumnId ?? null,
    createdAt: task.createdAt,
  };
}

/** The last response wins when the server sends an id twice. */
const uniqueById = (responses: TicketResponse[]) =>
  Array.from(new Map(responses.map(response => [response.id, response])).values());

export function normalizeSupportTicketListItem(
  ticket: WireTicket,
  productId: number,
  getDepartmentNameById: DepartmentNameResolver,
): SupportTicket {
  return {
    id: Number(ticket.id),
    title: ticket.title,
    description: ticket.description || '',
    status: ticket.status,
    priority: ticket.priority,
    fromDepartmentId: ticket.fromDepartmentId ?? null,
    toDepartmentId: ticket.toDepartmentId ?? null,
    fromDepartment:
      (typeof ticket.fromDepartment === 'string' && ticket.fromDepartment) ||
      getDepartmentNameById(ticket.fromDepartmentId),
    toDepartment:
      (typeof ticket.toDepartment === 'string' && ticket.toDepartment) || getDepartmentNameById(ticket.toDepartmentId),
    createdBy: normalizeAuthor(
      ticket.createdBy,
      ticket.createdBy?.department || getDepartmentNameById(ticket.fromDepartmentId),
    ),
    assignedTo: normalizeAssignee(ticket.assignedTo),
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
    completedAt: ticket.completedAt,
    responses: [],
    attachments: [],
    responseCount: Number(ticket.responseCount ?? ticket.ResponseCount ?? 0) || 0,
    attachmentCount: Number(ticket.attachmentCount ?? ticket.AttachmentCount ?? 0) || 0,
    sla: normalizeTicketSla(ticket.sla, ticket.status),
    productId,
  };
}

export function normalizeSupportTicketDetail(
  data: WireTicketDetail,
  productId: number,
  getDepartmentIdFromValue: DepartmentIdResolver,
  getDepartmentNameById: DepartmentNameResolver,
): SupportTicket {
  const ticketData = data.ticket;
  const fromDepartmentId = getDepartmentIdFromValue(ticketData.fromDepartmentId ?? ticketData.fromDepartment);
  const toDepartmentId = getDepartmentIdFromValue(ticketData.toDepartmentId ?? ticketData.toDepartment);

  return {
    id: Number(ticketData.id),
    title: ticketData.title,
    description: ticketData.description || '',
    status: ticketData.status,
    priority: ticketData.priority,
    fromDepartmentId,
    toDepartmentId,
    fromDepartment:
      typeof ticketData.fromDepartment === 'string'
        ? ticketData.fromDepartment
        : getDepartmentNameById(fromDepartmentId),
    toDepartment:
      typeof ticketData.toDepartment === 'string' ? ticketData.toDepartment : getDepartmentNameById(toDepartmentId),
    createdBy: normalizeAuthor(ticketData.createdBy, ticketData.createdBy?.department || ''),
    assignedTo: normalizeAssignee(ticketData.assignedTo),
    createdAt: ticketData.createdAt,
    updatedAt: ticketData.updatedAt,
    completedAt: ticketData.completedAt,
    sla: normalizeTicketSla(ticketData.sla, ticketData.status),
    responses: uniqueById((data.responses || []).map(normalizeResponse)),
    attachments: (data.attachments || []).map(att => ({
      id: att.id,
      name: att.name,
      url: att.url || '#',
      size: att.size || '0 MB',
    })),
    responseCount: Array.isArray(data.responses) ? data.responses.length : Number(ticketData.responseCount ?? 0) || 0,
    attachmentCount: Array.isArray(data.attachments)
      ? data.attachments.length
      : Number(ticketData.attachmentCount ?? 0) || 0,
    linkedTasks: (data.linkedTasks || ticketData.linkedTasks || []).map(normalizeLinkedTask),
    productId,
  };
}

export type RequesterTicketSummary = {
  id: number;
  title: string;
  status: SupportTicket['status'];
  priority: SupportTicket['priority'];
  createdAt: string;
};
export type RequesterHistory = {
  requesterId: number;
  totalCount: number;
  openCount: number;
  recent: RequesterTicketSummary[];
};
export type TicketFollowers = {
  available: boolean;
  isFollowing: boolean;
  followers: Array<{ userId: number; name: string }>;
};

export function normalizeFollowers(data: unknown): TicketFollowers {
  return {
    available: field(data, 'available') !== false,
    isFollowing: Boolean(field(data, 'isFollowing')),
    followers: (Array.isArray(field(data, 'followers')) ? (field(data, 'followers') as unknown[]) : [])
      .map(item => ({ userId: Number(field(item, 'userId')), name: text(item, ['name']) }))
      .filter(item => item.userId > 0),
  };
}
