import {
  getDefaultTaskCardDisplaySettings,
  mergeTaskCardDisplaySettings,
  normalizeTaskBoardDensity,
  parseTaskCardDisplaySettings,
} from '../boardDisplayPreferences';

describe('task board display preferences', () => {
  it('builds distinct defaults for compact and comfortable density', () => {
    expect(getDefaultTaskCardDisplaySettings('compact')).toMatchObject({
      description: false,
      priority: true,
      dueDate: true,
      assignee: true,
      storyPoints: true,
      subtasks: false,
      comments: false,
    });
    expect(getDefaultTaskCardDisplaySettings('comfortable')).toMatchObject({
      description: false,
      storyPoints: true,
      subtasks: true,
      comments: false,
    });
  });

  it('normalizes legacy density values and merges stored display settings', () => {
    expect(normalizeTaskBoardDensity('detailed')).toBe('comfortable');
    expect(normalizeTaskBoardDensity('compact')).toBe('compact');
    expect(
      parseTaskCardDisplaySettings('comfortable', JSON.stringify({ description: false, comments: false })),
    ).toMatchObject({
      description: false,
      priority: true,
      comments: false,
    });
    expect(mergeTaskCardDisplaySettings('compact', { storyPoints: true })).toMatchObject({
      description: false,
      storyPoints: true,
      assignee: true,
    });
  });
});
