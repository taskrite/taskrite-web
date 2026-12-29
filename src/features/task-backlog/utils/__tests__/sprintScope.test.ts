import { isAddedAfterSprintStart, sprintScopeChange } from '../sprintScope';

const sprint = { id: 5, status: 'active' as const, startDate: '2026-12-01' };
const task = (addedAt: string | null, storyPoints: number | null = 3) => ({
  storyPoints,
  sprints: [{ id: 5, name: 'S5', addedAt }],
});

describe('sprint scope creep', () => {
  test('work added on a later day than the start is flagged; the start day itself is planning', () => {
    expect(isAddedAfterSprintStart(task('2026-12-03T09:00:00'), sprint)).toBe(true);
    expect(isAddedAfterSprintStart(task('2026-12-01T05:00:00'), sprint)).toBe(false);
    expect(isAddedAfterSprintStart(task('2026-11-28T16:00:00Z'), sprint)).toBe(false);
  });

  test('needs a started sprint, a start date and a recorded join time for this sprint', () => {
    expect(isAddedAfterSprintStart(task('2026-12-03T09:00:00'), { ...sprint, status: 'planned' })).toBe(false);
    expect(isAddedAfterSprintStart(task('2026-12-03T09:00:00'), { ...sprint, startDate: undefined })).toBe(false);
    expect(isAddedAfterSprintStart(task(null), sprint)).toBe(false);
    expect(
      isAddedAfterSprintStart({ sprints: [{ id: 9, name: 'Other', addedAt: '2026-12-03T09:00:00' }] }, sprint),
    ).toBe(false);
    expect(isAddedAfterSprintStart(task('not a date'), sprint)).toBe(false);
    expect(isAddedAfterSprintStart(task('2026-12-03T09:00:00'), { ...sprint, status: 'completed' })).toBe(true);
  });

  test('sums the added work', () => {
    expect(
      sprintScopeChange(
        [task('2026-12-02T12:00:00', 5), task('2026-12-04T10:00:00', null), task('2026-12-01T05:00:00', 8)],
        sprint,
      ),
    ).toEqual({ count: 2, points: 5 });
  });
});
