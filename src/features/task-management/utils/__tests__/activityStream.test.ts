import { buildActivityStream } from '../activityStream';

const change = (id: number, at: string, actorUserId = 1, actorName = 'Ada') =>
  ({
    id,
    taskId: 7,
    actionType: 'Field Updated',
    fieldChanged: 'Priority',
    oldValue: 'low',
    newValue: 'high',
    actorUserId,
    actorName,
    createdAt: at,
  }) as never;
const comment = (id: number, at: string) => ({ id, text: 'hi', authorName: 'Bob', createdAt: at }) as never;

describe('activity stream grouping', () => {
  test("collapses one person's consecutive changes within ten minutes into one row, newest first", () => {
    const stream = buildActivityStream(
      [],
      [change(1, '2026-12-05T10:00:00Z'), change(2, '2026-12-05T10:04:00Z'), change(3, '2026-12-05T10:09:00Z')],
    );
    expect(stream).toHaveLength(1);
    expect(stream[0].kind === 'history' && stream[0].group.entries.map(entry => entry.id)).toEqual([3, 2, 1]);
  });

  test('the window runs from the previous change, and a gap starts a new row', () => {
    const stream = buildActivityStream([], [change(1, '2026-12-05T09:00:00Z'), change(2, '2026-12-05T10:00:00Z')]);
    expect(stream).toHaveLength(2);
  });

  test('another person or a comment in between starts a new row', () => {
    const byOther = buildActivityStream(
      [],
      [change(1, '2026-12-05T10:00:00Z'), change(2, '2026-12-05T10:01:00Z', 2, 'Grace')],
    );
    expect(byOther).toHaveLength(2);
    const split = buildActivityStream(
      [comment(9, '2026-12-05T10:02:00Z')],
      [change(1, '2026-12-05T10:00:00Z'), change(2, '2026-12-05T10:04:00Z')],
    );
    expect(split.map(event => event.kind)).toEqual(['history', 'comment', 'history']);
  });

  test('group keys are stable and unique', () => {
    const stream = buildActivityStream([], [change(1, '2026-12-05T08:00:00Z'), change(2, '2026-12-05T10:00:00Z')]);
    expect(stream.map(event => event.kind === 'history' && event.group.key)).toEqual(['activity-2', 'activity-1']);
  });
});
