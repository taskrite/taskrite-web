import { estimateProgress } from '../estimateProgress';

test('derives the remaining time from the original estimate unless one was saved', () => {
  expect(estimateProgress({ trackedHours: 1.5, original: 240, remaining: null })).toEqual({
    spent: 90,
    remaining: 150,
    total: 240,
    over: 0,
    percent: 38,
  });
  expect(estimateProgress({ trackedHours: 1, original: 240, remaining: 60 })).toMatchObject({
    remaining: 60,
    total: 120,
    percent: 50,
  });
});

test('reports time over the estimate and stays at 100 percent', () => {
  expect(estimateProgress({ trackedHours: 3, original: 120, remaining: undefined })).toEqual({
    spent: 180,
    remaining: 0,
    total: 180,
    over: 60,
    percent: 100,
  });
});

test('has nothing to compare with when no estimate was given', () => {
  expect(estimateProgress({ trackedHours: 2, original: null, remaining: null })).toEqual({
    spent: 120,
    remaining: null,
    total: null,
    over: 0,
    percent: 0,
  });
  expect(estimateProgress({ trackedHours: 0, original: 0, remaining: null }).percent).toBe(0);
});
