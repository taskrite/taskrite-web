import type { TimeEntry } from '../../types';
import {
  countHiddenRoleWorklogs,
  hoursPerCategory,
  hoursPerMember,
  limitDayGroups,
  periodTotals,
  recentTaskChoices,
  recentTaskTitles,
} from '../summary';

const entry = (patch: Partial<TimeEntry>): TimeEntry => ({
  id: 1,
  project: 'TaskRite',
  task: 'Work',
  category: 'development',
  hours: 1,
  date: '2026-11-18',
  notes: '',
  developer: 'Ada',
  developerId: 1,
  ...patch,
});

it('separates billable hours by what was recorded, else by category', () => {
  expect(
    periodTotals([
      entry({ hours: 2 }),
      entry({ hours: 1, category: 'meeting' }),
      entry({ hours: 4, category: 'meeting', billable: true }),
      entry({ hours: 8, billable: false }),
    ]),
  ).toEqual({ hours: 15, billableHours: 6 });
});

it('sums per person by id, then by name', () => {
  const totals = hoursPerMember([
    entry({ hours: 1 }),
    entry({ hours: 2, developer: 'Ada L.' }),
    entry({ hours: 4, developerId: undefined, developer: 'Grace' }),
  ]);
  expect(Array.from(totals)).toEqual([
    ['1', 3],
    ['Grace', 4],
  ]);
});

it('lists the largest category first', () => {
  expect(hoursPerCategory([entry({ hours: 1 }), entry({ hours: 3, category: 'design' })])).toEqual([
    ['design', 3],
    ['development', 1],
  ]);
});

it('cuts worklogs across days but keeps the total of a cut day', () => {
  const groups = [
    { date: '2026-11-18', entries: [entry({ id: 1 }), entry({ id: 2 })], totalHours: 2 },
    { date: '2026-11-17', entries: [entry({ id: 3 }), entry({ id: 4 })], totalHours: 2 },
    { date: '2026-11-16', entries: [entry({ id: 5 })], totalHours: 1 },
  ];
  const limited = limitDayGroups(groups, 3);
  expect(limited.map(group => group.entries.map(item => item.id))).toEqual([[1, 2], [3]]);
  expect(limited[1].totalHours).toBe(2);
});

it('offers the latest distinct tasks of the person logging time', () => {
  const entries = [
    entry({ task: 'Old', date: '2026-11-10', startTime: '09:00' }),
    entry({ task: 'Linked', taskId: 7, date: '2026-11-17', startTime: '09:00' }),
    entry({ task: 'Linked, renamed', taskId: 7, date: '2026-11-18', startTime: '08:00' }),
    entry({ task: 'Newest', date: '2026-11-18', startTime: '11:00' }),
    entry({ task: 'Someone else', developerId: 2, date: '2026-11-18', startTime: '12:00' }),
    entry({ task: '', date: '2026-11-18', startTime: '13:00' }),
  ];
  expect(recentTaskChoices(entries, 1)).toEqual([
    { title: 'Newest', taskId: undefined },
    { title: 'Linked, renamed', taskId: 7 },
    { title: 'Old', taskId: undefined },
  ]);
  expect(recentTaskTitles(entries, 2)).toEqual(['Old', 'Linked']);
});

it('counts worklogs of the week by people that timesheets leave out', () => {
  const members = [
    { userId: 1, name: 'Ada', roleName: 'Backend Developer' },
    { userId: 2, name: 'Grace', roleName: 'CTO' },
  ];
  const entries = [entry({}), entry({ developerId: 2 }), entry({ developerId: 2, date: '2026-11-10' })];
  expect(countHiddenRoleWorklogs(entries, members, [new Date(2026, 10, 18)])).toBe(1);
  expect(countHiddenRoleWorklogs(entries, members.slice(0, 1), [new Date(2026, 10, 18)])).toBe(0);
});
