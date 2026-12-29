import { adoptLegacyTimer, formatTimerElapsed, readTaskTimer, taskTimerStorageKey, timerEntrySeed } from '../taskTimer';

const at = (y: number, mo: number, d: number, h: number, mi: number, s = 0) => new Date(y, mo - 1, d, h, mi, s);
const timer = (start: Date) => ({ taskId: 7, productId: 1, title: 'Fix login', startedAt: start.toISOString() });

describe('task timer', () => {
  test('reads only well-formed stored timers', () => {
    expect(readTaskTimer(JSON.stringify(timer(at(2026, 12, 5, 9, 0))))).toMatchObject({
      taskId: 7,
      title: 'Fix login',
    });
    expect(readTaskTimer(null)).toBeNull();
    expect(readTaskTimer('{')).toBeNull();
    expect(readTaskTimer(JSON.stringify({ taskId: 'x', startedAt: 'now' }))).toBeNull();
    expect(readTaskTimer(JSON.stringify({ taskId: 3, startedAt: 'not a date' }))).toBeNull();
  });

  test('formats elapsed time', () => {
    const start = at(2026, 12, 5, 9, 0).toISOString();
    expect(formatTimerElapsed(start, at(2026, 12, 5, 9, 12, 5).getTime())).toBe('12:05');
    expect(formatTimerElapsed(start, at(2026, 12, 5, 10, 2, 5).getTime())).toBe('1:02:05');
    expect(formatTimerElapsed(start, at(2026, 12, 5, 8, 0).getTime())).toBe('00:00');
  });

  test('seeds the entry form with local start and end times', () => {
    expect(timerEntrySeed(timer(at(2026, 12, 5, 9, 15)), at(2026, 12, 5, 10, 40))).toEqual({
      task: 'Fix login',
      taskId: 7,
      date: '2026-12-05',
      startTime: '09:15',
      endTime: '10:40',
    });
  });

  test('gives at least one minute and keeps the entry on its start day', () => {
    expect(timerEntrySeed(timer(at(2026, 12, 5, 9, 15)), at(2026, 12, 5, 9, 15, 20)).endTime).toBe('09:16');
    expect(timerEntrySeed(timer(at(2026, 12, 5, 22, 0)), at(2026, 12, 6, 1, 0))).toMatchObject({
      date: '2026-12-05',
      endTime: '23:59',
    });
    expect(timerEntrySeed(timer(at(2026, 12, 5, 23, 59)), at(2026, 12, 5, 23, 59, 30))).toMatchObject({
      startTime: '23:59',
      endTime: '23:59',
    });
  });

  test('reads a timer started from Time Tracking, which has no task', () => {
    const startedAt = at(2026, 12, 5, 9, 0).toISOString();
    expect(readTaskTimer(JSON.stringify({ taskId: null, productId: 2, title: '', startedAt }))).toEqual({
      taskId: null,
      productId: 2,
      title: '',
      startedAt,
    });
    expect(timerEntrySeed({ taskId: null, productId: 2, title: '', startedAt }, at(2026, 12, 5, 9, 30))).toMatchObject({
      task: '',
      taskId: null,
      endTime: '09:30',
    });
  });

  test('moves the old Time Tracking timer into the shared one and removes the old keys', () => {
    localStorage.clear();
    const startedAt = at(2026, 12, 5, 8, 30).toISOString();
    localStorage.setItem('clockwork-running-timer:4:12', JSON.stringify({ startedAt, date: '2026-12-05' }));
    localStorage.setItem('clockwork-running-timer:4:99', JSON.stringify({ startedAt, date: '2026-12-05' }));
    expect(adoptLegacyTimer(localStorage, 12)).toEqual({ taskId: null, productId: 4, title: '', startedAt });
    expect(readTaskTimer(localStorage.getItem(taskTimerStorageKey(12)))).toMatchObject({ taskId: null, productId: 4 });
    expect(localStorage.getItem('clockwork-running-timer:4:12')).toBeNull();
    expect(localStorage.getItem('clockwork-running-timer:4:99')).not.toBeNull();
  });

  test('keeps a running task timer when an old Time Tracking timer is also left over', () => {
    localStorage.clear();
    const running = timer(at(2026, 12, 5, 9, 0));
    localStorage.setItem(taskTimerStorageKey(12), JSON.stringify(running));
    localStorage.setItem(
      'clockwork-running-timer:global:12',
      JSON.stringify({ startedAt: at(2026, 12, 5, 7, 0).toISOString() }),
    );
    expect(adoptLegacyTimer(localStorage, 12)).toBeNull();
    expect(readTaskTimer(localStorage.getItem(taskTimerStorageKey(12)))).toMatchObject({ taskId: 7 });
    expect(localStorage.getItem('clockwork-running-timer:global:12')).toBeNull();
  });
});
