import { mergeTaskAttachmentsUnique, mergeTaskCommentsNewestFirst } from '../taskManagementStateUtils';
import type { Task } from '@/features/task-management/types';

type Comment = Task['comments'][number] & { clientSortAt?: number };
const comment = (id: number, text: string, createdAt = '2026-11-15T10:00:00Z', clientSortAt?: number): Comment => ({
  id,
  text,
  author: 'Ada',
  authorId: 1,
  createdAt,
  clientSortAt,
});
const attachment = (id: number, name: string): Task['attachments'][number] => ({
  id,
  name,
  url: `/files/${id}`,
  size: '1 KB',
  uploadedAt: '2026-11-15',
});

describe('task merge compatibility', () => {
  test('keeps the first comment on equal dates and uses the newer duplicate otherwise', () => {
    const first = comment(1, 'incoming');
    const newer = comment(2, 'newer', '2026-11-15T11:00:00Z');
    const result = mergeTaskCommentsNewestFirst([first, comment(2, 'older')], [comment(1, 'equal'), newer]);
    expect(result).toEqual([newer, first]);
    expect(result[0]).toBe(newer);
    expect(result[1]).toBe(first);
  });

  test('preserves optimistic sort priority even when the server timestamp is newer', () => {
    const optimistic = comment(1, 'optimistic', '2026-11-15T09:00:00Z', 100);
    const server = comment(1, 'server', '2026-11-15T12:00:00Z');
    const next = comment(2, 'next', '2026-11-15T08:00:00Z', 200);
    expect(mergeTaskCommentsNewestFirst([optimistic, next], [server])).toEqual([next, optimistic]);
    expect(mergeTaskCommentsNewestFirst([server], [optimistic])).toEqual([optimistic]);
  });

  test('filters tombstones in both sources and preserves separate zero identities', () => {
    const zeroA = comment(0, 'first');
    const zeroB = comment(0, 'second');
    expect(
      mergeTaskCommentsNewestFirst([comment(5, 'deleted'), zeroA], [zeroB, comment(5, 'deleted again')], new Set([5])),
    ).toEqual([zeroA, zeroB]);
    expect(mergeTaskCommentsNewestFirst([zeroA], [zeroB], new Set([0]))).toEqual([]);
  });

  test('uses descending ids for equal or invalid dates and replaces an invalid date with a valid one', () => {
    const valid = comment(1, 'valid');
    expect(mergeTaskCommentsNewestFirst([comment(1, 'invalid', 'invalid')], [valid])).toEqual([valid]);
    expect(
      mergeTaskCommentsNewestFirst([comment(1, 'a'), comment(3, 'c'), comment(2, 'b')]).map(item => item.id),
    ).toEqual([3, 2, 1]);
    expect(
      mergeTaskCommentsNewestFirst([comment(1, 'a', 'invalid'), comment(2, 'b', 'invalid')]).map(item => item.id),
    ).toEqual([2, 1]);
  });

  test('preserves attachment position and applies the last duplicate fields', () => {
    const first = attachment(1, 'first');
    const second = attachment(2, 'second');
    const updated = { ...attachment(1, 'updated'), size: '2 KB' };
    const result = mergeTaskAttachmentsUnique([first, second], [updated]);
    expect(result).toEqual([updated, second]);
    expect(result[0]).not.toBe(first);
    expect(result[0]).not.toBe(updated);
    expect(result[1]).toBe(second);
  });

  test('keeps nonpositive attachment identities separate and normalizes positive numeric ids', () => {
    const zero = attachment(0, 'zero');
    const negative = attachment(-1, 'negative');
    const numericString = { ...attachment(1, 'string id'), id: '1' } as unknown as Task['attachments'][number];
    expect(mergeTaskAttachmentsUnique([zero, negative, attachment(1, 'old')], [zero, negative, numericString])).toEqual(
      [zero, negative, numericString, zero, negative],
    );
  });

  test('does not mutate frozen inputs and returns an independently owned result array', () => {
    const comments = [Object.freeze(comment(1, 'original'))];
    const attachments = [Object.freeze(attachment(1, 'original'))];
    Object.freeze(comments);
    Object.freeze(attachments);
    const mergedComments = mergeTaskCommentsNewestFirst(comments, [comment(1, 'updated', '2026-11-15T11:00:00Z')]);
    const mergedAttachments = mergeTaskAttachmentsUnique(attachments, [attachment(1, 'updated')]);
    expect(comments[0].text).toBe('original');
    expect(attachments[0].name).toBe('original');
    expect(mergedComments).not.toBe(comments);
    expect(mergedAttachments).not.toBe(attachments);
    expect(mergeTaskCommentsNewestFirst()).toEqual([]);
    expect(mergeTaskAttachmentsUnique()).toEqual([]);
  });
});
