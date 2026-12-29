import { sprintDays, suggestSprintCapacity } from '../capacitySuggestion';
import type { SprintHistoryItem } from '../../api/sprintPlanningApi';

const sprint = (
  id: number,
  completed: number | null,
  startDate?: string,
  endDate?: string,
  historyAvailable = true,
): SprintHistoryItem => ({
  sprintId: id,
  name: `S${id}`,
  startDate,
  endDate,
  completedAtUtc: endDate ? `${endDate}T18:00:00Z` : undefined,
  plannedStoryPoints: null,
  completedStoryPoints: completed,
  totalTasks: null,
  completedTasks: null,
  incompleteTasks: null,
  completionPercent: null,
  historyAvailable,
});

describe('capacity suggestion from velocity', () => {
  test('counts calendar days with both ends included', () => {
    expect(sprintDays('2026-12-01', '2026-12-14')).toBe(14);
    expect(sprintDays('2026-12-14', '2026-12-01')).toBeNull();
    expect(sprintDays(undefined, '2026-12-01')).toBeNull();
  });

  test('averages the last three measured sprints and scales to the new length', () => {
    const history = [
      sprint(1, 100, '2026-08-01', '2026-08-14'), // oldest, outside the window
      sprint(2, 20, '2026-09-01', '2026-09-14'),
      sprint(3, 30, '2026-10-01', '2026-10-14'),
      sprint(4, 22, '2026-11-01', '2026-11-14'),
      sprint(5, 99, '2026-11-15', '2026-11-28', false), // no history: ignored
    ];
    expect(suggestSprintCapacity(history, '2026-12-01', '2026-12-14')).toEqual({
      points: 24,
      basedOn: 3,
      averageVelocity: 24,
      scaled: true,
    });
    expect(suggestSprintCapacity(history, '2026-12-01', '2026-12-07')).toMatchObject({ points: 12, scaled: true });
  });

  test('falls back to the plain average, rounded down, when dates are missing', () => {
    expect(suggestSprintCapacity([sprint(1, 10), sprint(2, 15)], '2026-12-01', '2026-12-14')).toEqual({
      points: 12,
      basedOn: 2,
      averageVelocity: 12.5,
      scaled: false,
    });
  });

  test('gives no suggestion without measured history', () => {
    expect(suggestSprintCapacity([])).toBeNull();
    expect(suggestSprintCapacity([sprint(1, null, '2026-11-01', '2026-11-14')])).toBeNull();
  });
});
