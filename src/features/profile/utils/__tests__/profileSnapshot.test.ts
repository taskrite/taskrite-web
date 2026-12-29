import { draftOf, EMPTY_PROFILE, isDraftChanged, mapProfile, taskProgress } from '../profileSnapshot';

test('camelCase and PascalCase answers map to the same profile', () => {
  const expected = expect.objectContaining({
    name: 'Ada',
    surName: 'Lovelace',
    email: 'ada@example.test',
    totalTasks: 8,
    completedTasks: 0,
    resolvedTickets: null,
    products: [{ id: 3, name: 'Atlas', managerName: '' }],
  });
  expect(
    mapProfile({
      name: 'Ada',
      surName: 'Lovelace',
      mail: 'ada@example.test',
      totalTasks: 8,
      completedTasks: 0,
      products: [{ id: 3, name: 'Atlas' }, {}],
    }),
  ).toEqual(expected);
  expect(
    mapProfile({
      Name: 'Ada',
      SurName: 'Lovelace',
      Email: 'ada@example.test',
      TotalTasks: 8,
      CompletedTasks: 0,
      Products: [{ Id: 3, Name: 'Atlas' }],
    }),
  ).toEqual(expected);
  expect(mapProfile({})).toEqual(EMPTY_PROFILE);
});

test('task progress stays unknown for missing or contradictory counts', () => {
  const progress = (totalTasks: number | null, completedTasks: number | null) =>
    taskProgress({ ...EMPTY_PROFILE, totalTasks, completedTasks });
  expect(progress(8, 5)).toEqual({ openTasks: 3, completionRate: 63 });
  expect(progress(0, 0)).toEqual({ openTasks: 0, completionRate: null });
  expect(progress(null, 2)).toEqual({ openTasks: null, completionRate: null });
  expect(progress(1, 2)).toEqual({ openTasks: null, completionRate: null });
});

test('a draft counts as changed only when an editable field differs', () => {
  const profile = { ...EMPTY_PROFILE, name: 'Ada', surName: 'Lovelace' };
  expect(isDraftChanged(draftOf(profile), profile)).toBe(false);
  expect(isDraftChanged({ ...draftOf(profile), description: 'x' }, profile)).toBe(true);
});
