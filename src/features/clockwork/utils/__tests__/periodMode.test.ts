import type { SprintItem } from '@/features/task-management/api/taskData';
import { currentSprint, datedSprints, detectMode, monthPeriod, sprintProgress, weekPeriod } from '../periodMode';

const sprint = (id: number, startDate: string | null, endDate: string | null, patch = {}) =>
  ({ id, name: `Sprint ${id}`, status: 'planned', startDate, endDate, ...patch }) as unknown as SprintItem;

it('recognises a whole week or month, with the week start of the language', () => {
  const sunday = new Date(2026, 10, 15);
  expect(detectMode(weekPeriod(sunday, 'en'), 'en')).toBe('week');
  expect(detectMode(weekPeriod(sunday, 'en'), 'tr')).toBe('custom');
  expect(detectMode(monthPeriod(sunday), 'en')).toBe('month');
  expect(monthPeriod(new Date(2026, 0, 31), 1)).toEqual({
    start: new Date(2026, 1, 1),
    end: new Date(2026, 1, 28),
  });
});

it('keeps dated sprints, newest first', () => {
  const sprints = datedSprints([
    sprint(1, '2026-11-02', '2026-11-13'),
    sprint(2, '2026-11-16', '2026-11-27'),
    sprint(3, null, null),
    sprint(4, '2026-11-01', '2026-11-30', { isBacklog: true }),
    sprint(5, '2026-11-01', '2026-11-30', { status: 'cancelled' }),
  ]);
  expect(sprints.map(item => item.id)).toEqual([2, 1]);
  expect(currentSprint(sprints, new Date(2026, 10, 5))?.id).toBe(1);
  expect(currentSprint(sprints, new Date(2027, 0, 1))?.id).toBe(2);
  expect(currentSprint([], new Date())).toBeUndefined();
});

it('counts the days of a sprint', () => {
  const period = { start: new Date(2026, 10, 16), end: new Date(2026, 10, 27) };
  expect(sprintProgress(period, new Date(2026, 10, 18, 12))).toEqual({ total: 12, elapsed: 3, done: false });
  expect(sprintProgress(period, new Date(2026, 10, 1)).elapsed).toBe(0);
  expect(sprintProgress(period, new Date(2026, 11, 15))).toEqual({ total: 12, elapsed: 12, done: true });
});
