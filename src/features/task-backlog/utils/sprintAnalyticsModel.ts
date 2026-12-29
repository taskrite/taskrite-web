import type { SprintAnalytics } from '../api/sprintPlanningApi';
import { parseSprintDate } from './sprintCalendarModel';

export function buildBurndownSeries(analytics: SprintAnalytics) {
  const start = parseSprintDate(analytics.startDate?.slice(0, 10));
  const end = parseSprintDate(analytics.endDate?.slice(0, 10));
  if (!start || !end || end < start || (end.getTime() - start.getTime()) / 86400000 > 3660) {
    return analytics.daily.map(day => ({
      date: day.snapshotDate.slice(0, 10),
      remaining: day.remainingStoryPoints,
      ideal: null as number | null,
    }));
  }
  const points = new Map(analytics.daily.map(day => [day.snapshotDate.slice(0, 10), day.remainingStoryPoints]));
  const days = Math.round((end.getTime() - start.getTime()) / 86400000);
  return Array.from({ length: days + 1 }, (_, offset) => {
    const date = new Date(start);
    date.setDate(start.getDate() + offset);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    return {
      date: key,
      remaining: points.get(key) ?? null,
      ideal:
        analytics.commitmentValid && analytics.committedStoryPoints != null
          ? analytics.committedStoryPoints * (1 - offset / Math.max(1, days))
          : null,
    };
  });
}
