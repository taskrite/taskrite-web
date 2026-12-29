import type { Message } from '../../types';
import { applyMutation, normalizeMessage, normalizeMessages, unreadCountAfter } from '../messageList';

const row = { title: 'T', content: 'C', timestamp: '2026-11-20T10:00:00Z' };
const message = (id: number, read: boolean): Message => ({ ...row, id, read, category: 'system' });

test('coerces the id, the read flag and unknown categories', () => {
  expect(normalizeMessage({ ...row, id: '7', category: 'other', isRead: true, read: false })).toMatchObject({
    id: 7,
    category: 'notification',
    read: true,
  });
  expect(normalizeMessage({ ...row, id: 7, category: 'support' })).toMatchObject({ category: 'support', read: false });
});

test('drops rows without an id and keeps the last of a repeated one', () => {
  const rows = [{ ...row, id: 0 }, { ...row, id: 1, title: 'old' }, { ...row, id: '1', title: 'new' }, { ...row }];
  expect(normalizeMessages(rows).map(({ id, title }) => [id, title])).toEqual([[1, 'new']]);
});

test('applies a stored change to the list and the unread count', () => {
  const messages = [message(1, false), message(2, true)];
  expect(applyMutation(messages, { type: 'read', id: 1 }).map(item => item.read)).toEqual([true, true]);
  expect(applyMutation(messages, { type: 'delete', id: 1 }).map(item => item.id)).toEqual([2]);
  expect(applyMutation([message(1, false), message(3, false)], { type: 'read-all' }).every(item => item.read)).toBe(
    true,
  );
  expect(unreadCountAfter(5, messages, { type: 'delete', id: 1 })).toBe(4);
  expect(unreadCountAfter(5, messages, { type: 'delete', id: 2 })).toBe(5);
  expect(unreadCountAfter(0, messages, { type: 'read', id: 1 })).toBe(0);
  expect(unreadCountAfter(250, messages, { type: 'read-all' })).toBe(0);
});
