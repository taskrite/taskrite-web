import type { TimeEntry } from '../../types';
import { timedEntries, timelineAxis, workingSpan } from '../daySpan';
import { barHeight, hourAxis, hourAxisStep } from '../hourAxis';
import { shareRing, topProducts } from '../productShare';
import { sumPerWeek } from '../workload';

const at = (startTime?: string, endTime?: string) => ({ startTime, endTime }) as TimeEntry;

it('covers the highest bar with round ticks', () => {
  expect(hourAxis(7, hourAxisStep(7))).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] });
  expect(hourAxis(0, 2, 10).max).toBe(10);
  expect([10, 50, 200, 900].map(hourAxisStep)).toEqual([2, 10, 40, 200]);
  expect([0, 0.01, 5].map(hours => barHeight(hours, 10))).toEqual([1.5, 2, 50]);
});

it('widens the day axis to whole hours around early and late work', () => {
  const timed = timedEntries([at('06:30', '08:00'), at('18:00', '20:15'), at('12:00', '11:00'), at('09:00')]);
  expect(timed).toHaveLength(2);
  expect(workingSpan(timed)).toEqual({ first: 390, last: 1215 });
  expect(timelineAxis(timed)).toMatchObject({ start: 360, end: 1260 });
  expect(timelineAxis([])).toMatchObject({ start: 480, end: 1140 });
  expect(workingSpan([])).toBeNull();
});

it('sums the smallest products into one', () => {
  const totals = [5, 4, 3, 2, 1].map((hours, index) => ({ project: `P${index}`, hours }));
  expect(topProducts(totals, 5, 'Other')).toBe(totals);
  expect(topProducts(totals, 3, 'Other')).toEqual([totals[0], totals[1], { project: 'Other', hours: 6 }]);
});

it('draws one arc per value with a gap after it', () => {
  expect(shareRing([1, 1], 2, ['red', 'blue'])).toBe(
    'conic-gradient(red 0deg 179deg, var(--tr-color-surface-primary) 179deg 180deg, ' +
      'blue 180deg 359deg, var(--tr-color-surface-primary) 359deg 360deg)',
  );
});

it('sums seven days at a time from the first day', () => {
  const days = Array.from({ length: 9 }, (_, index) => ({ date: `day ${index}`, hours: 1 }));
  expect(sumPerWeek(days)).toEqual([
    { date: 'day 0', hours: 7 },
    { date: 'day 7', hours: 2 },
  ]);
});
