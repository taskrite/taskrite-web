import { field, text } from '@/lib/api/payload';
import type { LinkedTask, SupportTicket, TicketResponse } from '../types';
import { RESPONSE_ORIGIN_KEYS, responseOriginFrom } from './supportTicketAdapters';

/** The ticket itself, which may be wrapped in `ticket`, `data` or `item`. */
function readPayload(data: unknown): unknown {
  return field(data, 'ticket') ?? field(field(data, 'data'), 'ticket') ?? field(data, 'data', 'item', 'Ticket') ?? data;
}

function readArray(...values: unknown[]): unknown[] {
  for (const value of values) {
    if (Array.isArray(value)) return value;
  }
  return [];
}

function normalizePerson(value: unknown, fallback = 'Unknown') {
  if (!value) return undefined;
  if (typeof value === 'string') return { id: 0, name: value, department: '' };
  const first = text(value, ['name', 'Name', 'username', 'Username']);
  const last = text(value, ['surname', 'Surname']);
  const name =
    `${first} ${last}`.trim() || (field(value, 'email') as string) || (field(value, 'Email') as string) || fallback;
  return {
    id: Number(field(value, 'id', 'ID', 'Id', 'userId', 'UserId') ?? 0),
    name,
    department: (field(value, 'department', 'Department') ?? '') as string,
  };
}

/** The first value that is a non-blank text. */
function firstText(values: unknown[]) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return null;
}

/** Accepts every payload shape and spelling the ticket endpoint has used; missing texts get readable placeholders. */
export function normalizeDrawerTicket(data: unknown, productId: number): SupportTicket {
  const source = readPayload(data) || {};
  const createdBy = normalizePerson(field(source, 'createdBy', 'CreatedBy'), 'Unknown');
  const assignedTo = normalizePerson(field(source, 'assignedTo', 'AssignedTo'), '');
  const collection = (camel: string, pascal: string) =>
    readArray(field(data, camel), field(data, pascal), field(source, camel), field(source, pascal));
  const responses = collection('responses', 'Responses').map((response): TicketResponse => ({
    id: Number(field(response, 'id', 'ID', 'Id') ?? 0),
    content: text(response, ['content', 'Content', 'message', 'Message']),
    createdAt: text(response, ['createdAt', 'CreatedAt']),
    author: normalizePerson(field(response, 'author', 'Author', 'createdBy', 'CreatedBy'), 'Unknown') || {
      id: 0,
      name: 'Unknown',
      department: '',
    },
    attachments: [],
    isAutomated: Boolean(field(response, 'isAutomated', 'IsAutomated')),
    origin: responseOriginFrom(firstText(RESPONSE_ORIGIN_KEYS.map(key => field(response, key))), response),
  }));

  const linkedTasks = collection('linkedTasks', 'LinkedTasks')
    .map((task): LinkedTask => ({
      id: Number(field(task, 'id', 'ID', 'Id', 'taskId', 'TaskId') ?? 0),
      title: text(task, ['title', 'Title'], `Task #${field(task, 'id', 'Id') ?? ''}`),
      priority: field(task, 'priority', 'Priority') as LinkedTask['priority'],
      assignee: field(task, 'assignee', 'Assignee') as LinkedTask['assignee'],
      productColumnId: (field(task, 'productColumnId', 'ProductColumnId') ?? null) as LinkedTask['productColumnId'],
      createdAt: field(task, 'createdAt', 'CreatedAt') as LinkedTask['createdAt'],
    }))
    .filter(task => task.id > 0);

  return {
    id: Number(field(source, 'id', 'ID', 'Id', 'ticketId', 'TicketId') ?? 0),
    title: text(source, ['title', 'Title'], 'Untitled ticket'),
    description: text(source, ['description', 'Description']),
    status: text(source, ['status', 'Status'], 'open') as SupportTicket['status'],
    priority: text(source, ['priority', 'Priority'], 'medium') as SupportTicket['priority'],
    fromDepartmentId: (field(source, 'fromDepartmentId', 'FromDepartmentId') ??
      null) as SupportTicket['fromDepartmentId'],
    toDepartmentId: (field(source, 'toDepartmentId', 'ToDepartmentId') ?? null) as SupportTicket['toDepartmentId'],
    fromDepartment: String(field(source, 'fromDepartment', 'FromDepartment') ?? createdBy?.department ?? '-'),
    toDepartment: text(source, ['toDepartment', 'ToDepartment'], '-'),
    createdBy: {
      id: createdBy?.id ?? 0,
      name: createdBy?.name ?? 'Unknown',
      department: createdBy?.department ?? '',
    },
    assignedTo: assignedTo?.name ? { id: assignedTo.id, name: assignedTo.name } : undefined,
    createdAt: text(source, ['createdAt', 'CreatedAt']),
    updatedAt: text(source, ['updatedAt', 'UpdatedAt']),
    completedAt: field(source, 'completedAt', 'CompletedAt') as SupportTicket['completedAt'],
    responses,
    attachments: collection('attachments', 'Attachments').map(attachment => ({
      id: (field(attachment, 'id', 'ID', 'Id', 'fileId', 'FileId') ?? '') as number | string,
      name: text(attachment, ['name', 'Name', 'originalName', 'OriginalName'], 'Attachment'),
      url: text(attachment, ['url', 'Url'], '#'),
      size: text(attachment, ['size', 'Size']),
    })),
    linkedTasks,
    sla: field(source, 'sla', 'Sla') as SupportTicket['sla'],
    productId,
  };
}
