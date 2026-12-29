import { buildBurndownSeries } from '../sprintAnalyticsModel';
import type { SprintAnalytics } from '../../api/sprintPlanningApi';

it('leaves missing daily history empty and preserves a measured zero', () => {
  const analytics = {
    startDate: '2026-11-01T00:00:00',
    endDate: '2026-11-03T00:00:00',
    committedStoryPoints: 8,
    commitmentValid: true,
    daily: [
      { snapshotDate: '2026-11-01T00:00:00', remainingStoryPoints: 8 },
      { snapshotDate: '2026-11-03T00:00:00', remainingStoryPoints: 0 },
    ],
  } as SprintAnalytics;
  expect(buildBurndownSeries(analytics)).toEqual([
    { date: '2026-11-01', remaining: 8, ideal: 8 },
    { date: '2026-11-02', remaining: null, ideal: 4 },
    { date: '2026-11-03', remaining: 0, ideal: 0 },
  ]);
  expect(buildBurndownSeries({ ...analytics, commitmentValid: false }).map(point => point.ideal)).toEqual([
    null,
    null,
    null,
  ]);
});
