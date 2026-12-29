import type { ProductColumn } from '../../../types';
import {
  isTaskRevision,
  parseCdnFile,
  parseColumnDeleted,
  parseColumnOrders,
  parseCommentAdded,
  parseProductColumn,
  parseSubTaskCreated,
  parseSubTaskUpdated,
  reorderColumns,
  toTaskAttachment,
  upsertColumn,
} from '../taskRealtimePayloads';

const column = (id: number, columnOrder: number, columnName = `column-${id}`) =>
  ({ id, productId: 2, columnName, columnLabel: `Column ${id}`, columnOrder, status: 'todo' }) as ProductColumn;

test('only the 8 byte hex revision can order events', () => {
  expect(isTaskRevision('0x00000000000000Af')).toBe(true);
  expect(isTaskRevision('0x1')).toBe(false);
  expect(isTaskRevision(null)).toBe(false);
});

test('a comment is read from the event itself and from a wrapper that carries the task id outside', () => {
  expect(parseCommentAdded({ Id: 1, TaskId: 4, Author: 'Ada', Text: 'Hi', PrincipalId: 8 })).toMatchObject({
    taskId: 4,
    comment: { id: 1, author: 'Ada', text: 'Hi', authorId: 8, authorUserId: null },
  });
  expect(parseCommentAdded({ taskId: 5, comment: { id: 2, text: 'Hey' } })).toMatchObject({
    taskId: 5,
    comment: { id: 2, text: 'Hey' },
  });
});

test('subtask events share their fields; an update carries no creation date', () => {
  const raw = { Id: 3, TaskId: 4, Title: 'Sub', IsCompleted: true, CreatedAt: '2026-05-06T10:00:00Z' };
  expect(parseSubTaskCreated(raw)).toMatchObject({ id: 3, taskId: 4, isCompleted: true, createdAt: '2026-05-06' });
  expect(parseSubTaskUpdated(raw)).not.toHaveProperty('createdAt');
});

test('an uploaded file becomes an attachment with a readable size and a fallback name', () => {
  const file = parseCdnFile({
    Id: 7,
    Module: 'tasks',
    EntityId: 4,
    FileSize: 2048,
    UploadDate: '2026-05-06T10:00:00Z',
  });
  expect(file).toMatchObject({ id: 7, module: 'tasks', entityId: 4 });
  expect(toTaskAttachment(file)).toEqual({ id: 7, name: 'file_7', url: '', size: '2 KB', uploadedAt: '2026-05-06' });
  expect(toTaskAttachment({ ...file, originalName: 'a.pdf', fileSize: 0 })).toMatchObject({ name: 'a.pdf', size: '' });
});

describe('columns', () => {
  test('an update without a product belongs to the open one', () => {
    expect(parseProductColumn({ Id: 1, ColumnLabel: 'Doing' }, 2)).toMatchObject({ productId: 2, status: 'todo' });
    expect(parseProductColumn({ Id: 1, ProductId: 3 }, 2)).toMatchObject({ productId: 3 });
  });

  test('an update keeps the known name, a new column derives it; both end up in order', () => {
    const columns = [column(1, 1), column(2, 2)];
    expect(upsertColumn(columns, column(1, 3, '')).map(item => [item.id, item.columnName])).toEqual([
      [2, 'column-2'],
      [1, 'column-1'],
    ]);
    expect(upsertColumn(columns, column(9, 0, ''))[0]).toMatchObject({ id: 9, columnName: 'column-9' });
  });

  test('a new order changes only the columns it names', () => {
    const orders = parseColumnOrders({
      columnOrders: [
        { ColumnId: 1, Order: 5 },
        { ColumnId: 8, Order: 0 },
      ],
    });
    expect(reorderColumns([column(1, 1), column(2, 2)], orders).map(item => [item.id, item.columnOrder])).toEqual([
      [2, 2],
      [1, 5],
    ]);
    expect(parseColumnOrders([{ id: 1, order: 2 }]).get(1)).toBe(2);
    expect(parseColumnOrders({}).size).toBe(0);
  });

  test('a deleted column names a destination only when tasks moved there', () => {
    expect(parseColumnDeleted({ SourceColumnId: 1, DestinationColumnId: 2, AffectedTaskIds: [4, 'x'] })).toEqual({
      sourceColumnId: 1,
      destinationColumnId: 2,
      movedTaskIds: new Set([4]),
    });
    expect(parseColumnDeleted({ id: 1, productId: 2, destinationColumnId: 3, affectedTaskIds: [4, 5] })).toEqual({
      sourceColumnId: 1,
      destinationColumnId: 3,
      movedTaskIds: new Set([4, 5]),
    });
    expect(parseColumnDeleted({ Id: 1, DestinationColumnId: 2 }).destinationColumnId).toBeNull();
    expect(parseColumnDeleted({ Id: 1, AffectedTaskIds: [4] }).destinationColumnId).toBeNull();
  });
});
