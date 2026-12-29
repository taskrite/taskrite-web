import { field, flag, int, intOrNull, list, text, textOrNull } from '@/lib/api/payload';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import { getProfileImageValue } from '@/lib/images/profileImageUrl';
import type { CdnFile, ProductColumn, SubTask, Task } from '../../types';
import { toLocalDateTimeStringFromValue } from '../../utils/realtime/taskManagementStateUtils';

const BYTES_PER_KB = 1024;
const REVISION = /^0x[0-9a-f]{16}$/i;

export type TaskComment = Task['comments'][number];
type TaskAttachment = Task['attachments'][number];

export const isTaskRevision = (value: string | null | undefined): value is string => REVISION.test(value ?? '');

/** A new comment with the task it belongs to; some events wrap the comment, some are the comment. */
export function parseCommentAdded(raw: unknown): { taskId: number; comment: TaskComment } {
  const payload = field(raw, 'comment', 'Comment', 'data', 'Data') ?? raw;
  return {
    taskId: Number(field(payload, 'TaskId', 'taskId') ?? int(raw, 'TaskId', 'taskId')),
    comment: {
      id: int(payload, 'Id', 'id'),
      author: text(payload, ['Author', 'author']),
      authorId: intOrNull(payload, 'AuthorId', 'authorId', 'PrincipalId', 'principalId'),
      authorType: textOrNull(payload, 'AuthorType', 'authorType'),
      authorUserId: intOrNull(payload, 'AuthorUserId', 'authorUserId'),
      avatarUrl: getProfileImageValue(payload) ?? null,
      profileImageUrl: textOrNull(payload, 'ProfileImageUrl', 'profileImageUrl'),
      text: text(payload, ['Text', 'text']),
      createdAt: toLocalDateTimeStringFromValue(textOrNull(payload, 'CreatedAt', 'createdAt')),
    },
  };
}

const parseSubTaskFields = (raw: unknown) => ({
  id: int(raw, 'Id', 'id'),
  taskId: int(raw, 'TaskId', 'taskId'),
  title: text(raw, ['Title', 'title']),
  isCompleted: flag(raw, 'IsCompleted', 'isCompleted'),
  assignee: text(raw, ['Assignee', 'assignee']),
  assigneeId: int(raw, 'AssigneeId', 'assigneeId'),
  completedAt: textOrNull(raw, 'CompletedAt', 'completedAt') ?? undefined,
});

export const parseSubTaskCreated = (raw: unknown): SubTask => ({
  ...parseSubTaskFields(raw),
  createdAt: parseBusinessTimestamp(textOrNull(raw, 'CreatedAt', 'createdAt') ?? Date.now())
    .toISOString()
    .split('T')[0],
});

export const parseSubTaskUpdated = (raw: unknown) => ({
  ...parseSubTaskFields(raw),
  updatedAt: textOrNull(raw, 'UpdatedAt', 'updatedAt') ?? undefined,
});

export const parseCdnFile = (raw: unknown): CdnFile => ({
  id: int(raw, 'id', 'Id'),
  originalName: text(raw, ['originalName', 'OriginalName', 'name', 'Name']),
  module: text(raw, ['module', 'Module']),
  entityId: int(raw, 'entityId', 'EntityId'),
  url: text(raw, ['url', 'Url']),
  mimeType: text(raw, ['mimeType', 'MimeType']),
  fileSize: int(raw, 'fileSize', 'FileSize'),
  uploadDate: text(raw, ['uploadDate', 'UploadDate'], new Date().toISOString()),
  uploaderName: text(raw, ['uploaderName', 'UploaderName', 'createdBy', 'CreatedBy']),
  uploadedBy: int(raw, 'uploadedBy', 'UploadedBy', 'uploaderId', 'UploaderId', 'createdById', 'CreatedById'),
});

/** The attachment a task lists for an uploaded file. */
export const toTaskAttachment = (file: CdnFile): TaskAttachment => ({
  id: file.id,
  name: file.originalName || `file_${file.id}`,
  url: file.url,
  size: file.fileSize ? `${Math.round(file.fileSize / BYTES_PER_KB)} KB` : '',
  uploadedAt: new Date(file.uploadDate).toISOString().split('T')[0],
});

export const parseProductColumn = (raw: unknown, currentProductId: number): ProductColumn =>
  ({
    id: int(raw, 'Id', 'id'),
    productId: Number(field(raw, 'ProductId', 'productId') ?? currentProductId),
    columnName: text(raw, ['ColumnName', 'columnName', 'name']),
    columnLabel: text(raw, ['ColumnLabel', 'columnLabel', 'label']),
    icon: text(raw, ['Icon', 'icon']),
    color: text(raw, ['Color', 'color']),
    status: text(raw, ['Status', 'status'], 'todo'),
    columnOrder: int(raw, 'ColumnOrder', 'columnOrder'),
    isDefault: flag(raw, 'IsDefault', 'isDefault'),
  }) as ProductColumn;

const byColumnOrder = (first: ProductColumn, second: ProductColumn) => first.columnOrder - second.columnOrder;

/** Adds or replaces a column; an event without the internal name keeps the known one or derives it from the label. */
export function upsertColumn(columns: ProductColumn[], column: ProductColumn): ProductColumn[] {
  if (columns.some(item => item.id === column.id)) {
    return columns
      .map(item =>
        item.id === column.id ? { ...item, ...column, columnName: column.columnName || item.columnName } : item,
      )
      .sort(byColumnOrder);
  }
  const columnName = column.columnName || column.columnLabel.toLowerCase().replace(/\s+/g, '-');
  return [...columns, { ...column, columnName }].sort(byColumnOrder);
}

/** New order per column id; the event is the list itself or carries it under one of several names. */
export function parseColumnOrders(raw: unknown): Map<number, number> {
  const items = Array.isArray(raw) ? raw : list(raw, 'columnOrders', 'ColumnOrders', 'items');
  return new Map(
    items.map(item => [
      int(item, 'ColumnId', 'columnId', 'Id', 'id'),
      int(item, 'Order', 'order', 'ColumnOrder', 'columnOrder'),
    ]),
  );
}

export const reorderColumns = (columns: ProductColumn[], orders: ReadonlyMap<number, number>): ProductColumn[] =>
  columns.map(column => ({ ...column, columnOrder: orders.get(column.id) ?? column.columnOrder })).sort(byColumnOrder);

/** A deleted column and the tasks the server moved to another one; `destinationColumnId` is null when none moved. */
export function parseColumnDeleted(raw: unknown) {
  const destination = Number(textOrNull(raw, 'DestinationColumnId', 'destinationColumnId') ?? NaN);
  const movedTaskIds = new Set(
    list(raw, 'AffectedTaskIds', 'affectedTaskIds')
      .map(Number)
      .filter(id => !Number.isNaN(id)),
  );
  return {
    sourceColumnId: int(raw, 'SourceColumnId', 'sourceColumnId', 'Id', 'id'),
    destinationColumnId: Number.isNaN(destination) || movedTaskIds.size === 0 ? null : destination,
    movedTaskIds,
  };
}
