import {
  buildCalendarSprints,
  buildSprintCalendarRange,
  buildSprintCalendarTicks,
  getTodayOffsetPercent,
} from '../sprintCalendarModel';
import type { SprintItem } from '@/features/task-management';

function sprint(overrides: Partial<SprintItem>): SprintItem {
  return {
    id: overrides.id ?? 1,
    productId: 1,
    name: overrides.name ?? 'Sprint',
    status: overrides.status ?? 'planned',
    startDate: overrides.startDate,
    endDate: overrides.endDate,
    isBacklog: overrides.isBacklog,
    capacityPoints: overrides.capacityPoints ?? null,
  };
}

function localDateKey(date: Date | undefined) {
  if (!date) return '';
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

describe('sprintCalendarModel', () => {
  it('filters backlog items and sorts dated sprints first', () => {
    const today = new Date('2026-09-10T00:00:00');

    const items = buildCalendarSprints(
      [
        sprint({ id: 1, name: 'Backlog', isBacklog: true }),
        sprint({ id: 2, name: 'Later', startDate: '2026-09-20', endDate: '2026-09-25' }),
        sprint({ id: 3, name: 'Current', startDate: '2026-09-08', endDate: '2026-09-12' }),
        sprint({ id: 4, name: 'No dates' }),
      ],
      today,
    );

    expect(items.map(item => item.sprint.name)).toEqual(['Current', 'Later', 'No dates']);
    expect(items[0].durationDays).toBe(5);
    expect(items[0].isCurrent).toBe(true);
  });

  it('builds an inclusive calendar range from dated sprints', () => {
    const items = buildCalendarSprints(
      [
        sprint({ id: 1, name: 'A', startDate: '2026-09-02', endDate: '2026-09-04' }),
        sprint({ id: 2, name: 'B', startDate: '2026-09-10', endDate: '2026-09-12' }),
      ],
      new Date('2026-09-03T00:00:00'),
    );

    const range = buildSprintCalendarRange(items);

    expect(localDateKey(range?.start)).toBe('2026-09-02');
    expect(localDateKey(range?.end)).toBe('2026-09-12');
    expect(range?.totalDays).toBe(11);
  });

  it('does not invent a duration when a sprint ends before it starts', () => {
    const items = buildCalendarSprints(
      [sprint({ id: 1, startDate: '2026-09-12', endDate: '2026-09-10' })],
      new Date('2026-09-11T00:00:00'),
    );

    expect(items[0].hasDates).toBe(false);
    expect(items[0].durationDays).toBeNull();
    expect(buildSprintCalendarRange(items)).toBeNull();
  });

  it('returns ticks including the final range end and today offset', () => {
    const range = {
      start: new Date('2026-09-01T00:00:00'),
      end: new Date('2026-09-10T00:00:00'),
      totalDays: 10,
    };

    const ticks = buildSprintCalendarTicks(range, 4);

    expect(localDateKey(ticks.at(-1))).toBe('2026-09-10');
    expect(getTodayOffsetPercent(range, new Date('2026-09-06T00:00:00'))).toBe(50);
    expect(getTodayOffsetPercent(range, new Date('2026-09-20T00:00:00'))).toBeNull();
  });
});
