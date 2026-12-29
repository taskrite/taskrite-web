import {
  confirmWipLimit,
  daysUntil,
  formatEstimate,
  normalizeTaskType,
  parseEstimate,
  priorityRank,
  wipState,
} from '../taskPlanning';

describe('parseEstimate', () => {
  it('reads plain hours, decimal commas and unit forms in both languages', () => {
    expect(parseEstimate('3')).toBe(180);
    expect(parseEstimate('1,5')).toBe(90);
    expect(parseEstimate('2h 30m')).toBe(150);
    expect(parseEstimate('2s 30d')).toBe(150);
    expect(parseEstimate('90m')).toBe(90);
    expect(parseEstimate('4h')).toBe(240);
  });

  it('returns null for empty input and NaN for text it cannot read', () => {
    expect(parseEstimate('  ')).toBeNull();
    expect(parseEstimate('soon')).toBeNaN();
    expect(parseEstimate('h')).toBeNaN();
  });
});

describe('formatEstimate', () => {
  it('formats minutes with the locale units', () => {
    expect(formatEstimate(150, 'en')).toBe('2h 30m');
    expect(formatEstimate(120, 'tr')).toBe('2s');
    expect(formatEstimate(45, 'tr')).toBe('45d');
    expect(formatEstimate(null, 'en')).toBe('');
  });
});

describe('daysUntil', () => {
  const today = new Date(2026, 11, 4, 18, 30);
  it('counts whole calendar days and goes negative once the date has passed', () => {
    expect(daysUntil('2026-12-10', today)).toBe(6);
    expect(daysUntil('2026-12-04T00:00:00', today)).toBe(0);
    expect(daysUntil('2026-12-01', today)).toBe(-3);
    expect(daysUntil(null, today)).toBeNull();
  });
});

describe('priorities, types and WIP', () => {
  it('ranks critical first and unknown values last', () => {
    expect(['low', 'critical', 'x', 'high'].sort((a, b) => priorityRank(a) - priorityRank(b))).toEqual([
      'critical',
      'high',
      'low',
      'x',
    ]);
  });

  it('normalizes task types', () => {
    expect(normalizeTaskType(' Epic ')).toBe('epic');
    expect(normalizeTaskType('feature')).toBeUndefined();
  });

  it('reports the WIP state only for limited columns', () => {
    expect(wipState(3, null)).toBeNull();
    expect(wipState(3, 3)).toEqual({ count: 3, limit: 3, over: false, atLimit: true });
    expect(wipState(4, 3)?.over).toBe(true);
  });
});

describe('confirmWipLimit', () => {
  const columns = [
    { id: 1, columnLabel: 'Doing', wipLimit: 2 },
    { id: 2, columnLabel: 'Done', wipLimit: null },
  ];

  it('asks only when the move would go over the limit', async () => {
    const confirm = jest.fn().mockResolvedValue(false);
    await expect(confirmWipLimit({ productColumnId: 2 }, 1, columns, 1, 'en', confirm)).resolves.toBe(true);
    await expect(confirmWipLimit({ productColumnId: 1 }, 1, columns, 5, 'en', confirm)).resolves.toBe(true);
    await expect(confirmWipLimit({ productColumnId: 1 }, 2, columns, 50, 'en', confirm)).resolves.toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    await expect(confirmWipLimit({ productColumnId: 2 }, 1, columns, 2, 'en', confirm)).resolves.toBe(false);
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0][0].description).toContain('Doing');
  });
});
