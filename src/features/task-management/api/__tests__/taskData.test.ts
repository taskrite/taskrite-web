import { normalizeTask } from '../taskData';

describe('taskData', () => {
  describe('normalizeTask', () => {
    it('normalizes assignee avatar fields from direct task payloads', () => {
      const task = normalizeTask({
        Id: 11,
        Title: 'Avatar task',
        Assignee: 'Ada Lovelace',
        AssigneeAvatarUrl: 'https://cdn.local/ada.png',
      });

      expect(task.assigneeAvatarUrl).toBe('https://cdn.local/ada.png');
      expect(task.assigneeProfileImageUrl).toBe('https://cdn.local/ada.png');
    });

    it('falls back to common nested assignee image fields', () => {
      const task = normalizeTask({
        id: 12,
        title: 'Nested avatar task',
        assignee: 'Grace Hopper',
        assignedTo: {
          name: 'Grace Hopper',
          PhotoUrl: 'https://cdn.local/grace.png',
        },
      });

      expect(task.assigneeAvatarUrl).toBe('https://cdn.local/grace.png');
      expect(task.assigneeProfileImageUrl).toBe('https://cdn.local/grace.png');
    });
  });
});

describe('normalizeTask planning fields', () => {
  it('leaves out planning fields a realtime payload does not carry, so spread merges keep the known values', () => {
    const realtime = normalizeTask({ Id: 1, Title: 'Moved', ProductColumnId: 2 });
    expect(Object.keys(realtime)).not.toEqual(expect.arrayContaining(['taskType']));
    expect('parentTaskId' in realtime).toBe(false);
    expect('openBlockerCount' in realtime).toBe(false);

    const known = normalizeTask({
      Id: 1,
      Title: 'Card',
      TaskType: 'story',
      ParentTaskId: 4,
      ParentTaskTitle: 'Billing',
      OpenBlockerCount: 1,
    });
    expect({ ...known, ...realtime }).toMatchObject({
      taskType: 'story',
      parentTaskId: 4,
      parentTaskTitle: 'Billing',
      openBlockerCount: 1,
      productColumnId: 2,
    });
  });

  it('keeps an explicit null so a cleared epic or estimate is applied', () => {
    expect(normalizeTask({ Id: 1, ParentTaskId: null, OriginalEstimateMinutes: null })).toMatchObject({
      parentTaskId: null,
      originalEstimateMinutes: null,
    });
  });
});
