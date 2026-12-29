import { isTaskEstimated, isTaskReady, matchesReadinessFilter, readinessGaps } from '../backlogReadiness';

const ready = {
  storyPoints: 3,
  originalEstimateMinutes: null,
  acceptanceCriteria: '- [ ] works offline',
  openBlockerCount: 0,
};

describe('backlog readiness (DoR)', () => {
  test('a sized task with criteria and no open blocker is ready', () => {
    expect(readinessGaps(ready)).toEqual([]);
    expect(isTaskReady(ready)).toBe(true);
  });

  test('counts story points, zero included, or a time estimate as an estimate', () => {
    expect(isTaskEstimated({ ...ready, storyPoints: 0 })).toBe(true);
    expect(isTaskEstimated({ ...ready, storyPoints: null, originalEstimateMinutes: 90 })).toBe(true);
    expect(isTaskEstimated({ ...ready, storyPoints: null, originalEstimateMinutes: 0 })).toBe(false);
    expect(isTaskEstimated({ ...ready, storyPoints: undefined, originalEstimateMinutes: undefined })).toBe(false);
  });

  test('lists every missing piece', () => {
    expect(readinessGaps({ storyPoints: null, acceptanceCriteria: '  \n ', openBlockerCount: 2 })).toEqual([
      'estimate',
      'criteria',
      'blocked',
    ]);
    expect(readinessGaps({ ...ready, acceptanceCriteria: 'Plain sentence also counts' })).toEqual([]);
  });

  test('filters', () => {
    const unsized = { ...ready, storyPoints: null };
    expect(matchesReadinessFilter(unsized, 'all')).toBe(true);
    expect(matchesReadinessFilter(unsized, 'unestimated')).toBe(true);
    expect(matchesReadinessFilter(ready, 'unestimated')).toBe(false);
    expect(matchesReadinessFilter(ready, 'ready')).toBe(true);
    expect(matchesReadinessFilter(unsized, 'ready')).toBe(false);
    expect(matchesReadinessFilter(unsized, 'notReady')).toBe(true);
  });
});
