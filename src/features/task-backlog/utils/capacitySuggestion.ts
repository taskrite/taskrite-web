import type { SprintHistoryItem } from '../api/sprintPlanningApi';

export type CapacitySuggestion = { points: number; basedOn: number; averageVelocity: number; scaled: boolean };

const DAY = 86_400_000;
const parseDay = (value?: string) => {
  if (!value) return null;
  const time = Date.parse(`${value.slice(0, 10)}T00:00:00Z`);
  return Number.isFinite(time) ? time : null;
};
/** Calendar days, both ends included; null when either date is missing or the range is backwards. */
export function sprintDays(startDate?: string, endDate?: string): number | null {
  const start = parseDay(startDate),
    end = parseDay(endDate);
  if (start === null || end === null || end < start) return null;
  return Math.round((end - start) / DAY) + 1;
}

/**
 * Capacity from recent velocity: the completed points of the last few closed sprints with history.
 * When every one of them and the new sprint have dates, it is scaled by length (points per day), so a
 * one-week sprint after two-week ones is not over-planned. Rounded down: a suggestion should not overcommit.
 */
export function suggestSprintCapacity(
  history: readonly SprintHistoryItem[],
  newStart?: string,
  newEnd?: string,
  window = 3,
): CapacitySuggestion | null {
  const measured = history
    .filter(item => item.historyAvailable && item.completedStoryPoints != null && item.completedStoryPoints >= 0)
    .sort((a, b) => (b.completedAtUtc ?? b.endDate ?? '').localeCompare(a.completedAtUtc ?? a.endDate ?? ''))
    .slice(0, window);
  if (measured.length === 0) return null;
  const averageVelocity = measured.reduce((sum, item) => sum + (item.completedStoryPoints ?? 0), 0) / measured.length;
  const newDays = sprintDays(newStart, newEnd);
  const pastDays = measured.map(item => sprintDays(item.startDate, item.endDate));
  if (newDays !== null && pastDays.every(days => days !== null)) {
    const totalDays = pastDays.reduce<number>((sum, days) => sum + (days ?? 0), 0);
    const perDay = measured.reduce((sum, item) => sum + (item.completedStoryPoints ?? 0), 0) / totalDays;
    return { points: Math.floor(perDay * newDays), basedOn: measured.length, averageVelocity, scaled: true };
  }
  return { points: Math.floor(averageVelocity), basedOn: measured.length, averageVelocity, scaled: false };
}
