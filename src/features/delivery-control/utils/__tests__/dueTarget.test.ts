import type { DeliveryItem } from '../../api/deliveryControlApi';
import { describeTarget, formatDuration, slaElapsedPercent } from '../dueTarget';

const item = (extra: Partial<DeliveryItem>) => ({ id: 1, workType: 'Ticket', signals: [], ...extra }) as DeliveryItem;

describe('formatDuration', () => {
  it('uses the largest unit that fits', () => {
    expect(formatDuration(59, 'en')).toContain('59');
    expect(formatDuration(61, 'en')).toContain('1');
    expect(formatDuration(2 * 1440 + 5, 'en')).toContain('2');
    expect(formatDuration(1439, 'en')).toContain('23');
  });

  it('words overdue time differently from time left', () => {
    expect(formatDuration(-30, 'en')).not.toBe(formatDuration(30, 'en'));
  });

  it('has no text without a usable number', () => {
    expect(formatDuration(undefined, 'en')).toBe('—');
    expect(formatDuration(Number.NaN, 'en')).toBe('—');
  });
});

describe('describeTarget', () => {
  it('shows a task by its remaining time', () => {
    expect(describeTarget(item({ workType: 'Task', remainingMinutes: 30 }), 'en')).toBe(formatDuration(30, 'en'));
    expect(describeTarget(item({ workType: 'Task', dueDate: '2026-11-08' }), 'en')).toBe('—');
  });

  it('never presents an unclassified ticket overrun as a breach', () => {
    expect(describeTarget(item({ slaRemainingMinutes: -5 }), 'en')).toBe('—');
    expect(describeTarget(item({ slaRemainingMinutes: 5 }), 'en')).toBe(formatDuration(5, 'en'));
  });
});

describe('slaElapsedPercent', () => {
  it('stays within the bar', () => {
    expect(slaElapsedPercent(item({ slaState: 'active', slaPercentage: 140 }))).toBe(100);
    expect(slaElapsedPercent(item({ slaState: 'active', slaPercentage: -3 }))).toBe(0);
  });

  it('needs a running clock', () => {
    expect(slaElapsedPercent(item({ slaState: 'notStarted', slaPercentage: 40 }))).toBeNull();
    expect(slaElapsedPercent(item({ slaState: 'active' }))).toBeNull();
  });
});
