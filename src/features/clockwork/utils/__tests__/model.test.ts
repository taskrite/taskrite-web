import {
  buildDailyWorklogGroups,
  buildContinuousTrend,
  buildTeamAnalytics,
  buildTimesheetModel,
  filterClockworkEntries,
} from '../model';
import type { TimeEntry } from '../../types';

const entry = (overrides: Partial<TimeEntry>): TimeEntry => ({
  id: 1,
  project: 'TaskRite',
  task: 'Implement auth',
  category: 'development',
  hours: 1,
  date: '2026-10-03',
  notes: '',
  developer: 'Ada',
  developerId: 10,
  startTime: '09:00',
  endTime: '10:00',
  ...overrides,
});

describe('clockwork model transformations', () => {
  it('groups daily worklogs and preserves date totals', () => {
    const groups = buildDailyWorklogGroups([
      entry({ id: 1, date: '2026-10-03', hours: 2, startTime: '11:00' }),
      entry({ id: 2, date: '2026-10-03', hours: 1.5, startTime: '09:00' }),
      entry({ id: 3, date: '2026-10-02', hours: 1 }),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0].date).toBe('2026-10-03');
    expect(groups[0].totalHours).toBe(3.5);
    expect(groups[0].entries.map(item => item.id)).toEqual([2, 1]);
  });

  it('keeps multiple worklogs in one timesheet cell instead of overwriting them', () => {
    const weekDays = Array.from({ length: 7 }, (_, index) => new Date(2026, 8, 28 + index));
    const rows = buildTimesheetModel(
      [
        entry({ id: 1, taskId: 99, date: '2026-10-01', hours: 1 }),
        entry({ id: 2, taskId: 99, date: '2026-10-01', hours: 2 }),
      ],
      weekDays,
    );

    expect(rows).toHaveLength(1);
    const thursday = rows[0].cells.find(cell => cell.date === '2026-10-01');
    expect(thursday?.hours).toBe(3);
    expect(thursday?.entries.map(item => item.id)).toEqual([1, 2]);
  });

  it('builds deterministic team analytics from visible worklogs', () => {
    const analytics = buildTeamAnalytics([
      entry({ id: 1, developer: 'Ada', developerId: 10, hours: 2, billable: true }),
      entry({ id: 2, developer: 'Ada', developerId: 10, hours: 1, category: 'meeting', billable: false }),
      entry({ id: 3, developer: 'Grace', developerId: 11, project: 'Support', hours: 3 }),
    ]);

    expect(analytics.totalHours).toBe(6);
    expect(analytics.billableHours).toBe(5);
    expect(analytics.nonBillableHours).toBe(1);
    expect(analytics.activeContributors).toBe(2);
    expect(analytics.memberTotals.map(member => member.developer)).toEqual(['Ada', 'Grace']);
    expect(analytics.projectTotals[0]).toMatchObject({ project: 'TaskRite', hours: 3 });
  });

  it('groups different tasks and projects by developer while keeping people on the same task separate', () => {
    const days = [new Date(2026, 9, 3)];
    const rows = buildTimesheetModel(
      [
        entry({ id: 1, taskId: 99, hours: 2 }),
        entry({ id: 2, taskId: 100, task: 'Another task', project: 'Support', hours: 1 }),
        entry({ id: 3, taskId: 99, developer: 'Grace', developerId: 11, hours: 4 }),
      ],
      days,
      [
        { userId: 10, name: 'Ada', roleName: 'Software Developer' },
        { userId: 11, name: 'Grace', roleName: 'QA Engineer' },
      ],
    );
    expect(rows).toHaveLength(2);
    expect(rows.find(row => row.developerId === 10)?.cells[0].entries.map(item => item.id)).toEqual([1, 2]);
    expect(rows.find(row => row.developerId === 10)?.totalHours).toBe(3);
    expect(rows.find(row => row.developerId === 11)?.totalHours).toBe(4);
  });

  it('includes eligible product members with no records and excludes CTO, Other and former members even with records', () => {
    const rows = buildTimesheetModel(
      [entry({ developerId: 1, hours: 8 }), entry({ developerId: 2, hours: 7 }), entry({ developerId: 99, hours: 6 })],
      [new Date(2026, 9, 3)],
      [
        { userId: 1, name: 'Owner', roleName: ' cTo ' },
        { userId: 2, name: 'External', roleName: 'OTHER' },
        { userId: 3, name: 'Developer', roleName: 'Backend Developer' },
        { userId: 4, name: 'Analyst', roleName: 'Business Analyst' },
      ],
    );
    expect(rows.map(row => row.developer)).toEqual(['Analyst', 'Developer']);
    expect(rows.every(row => row.totalHours === 0 && row.cells[0].hours === 0)).toBe(true);
  });

  it('retains distinct identities with identical names and applies member selection to zero-worklog rows', () => {
    const members = [
      { userId: 10, name: 'Alex' },
      { userId: 11, name: 'Alex' },
    ];
    expect(buildTimesheetModel([], [new Date(2026, 9, 3)], members)).toHaveLength(2);
    expect(
      buildTimesheetModel([], [new Date(2026, 9, 3)], members, { userId: 11 }).map(row => row.developerId),
    ).toEqual([11]);
    expect(buildTimesheetModel([], [new Date(2026, 9, 3)], members, { search: 'nobody' })).toEqual([]);
  });

  it('searches current roster names even when a saved developer name is out of date', () => {
    const entries = filterClockworkEntries([entry({ developer: 'Old name' })], {
      search: 'ada',
      members: [{ userId: 10, name: 'Ada' }],
    });
    expect(entries).toHaveLength(1);
  });

  it('applies search, category, user, and project filters together', () => {
    const entries = [
      entry({ id: 1, task: 'Implement auth', developerId: 10 }),
      entry({ id: 2, task: 'Write docs', category: 'documentation', developerId: 11 }),
      entry({ id: 3, task: 'Fix auth test', project: 'Support', developerId: 10 }),
    ];

    expect(
      filterClockworkEntries(entries, { search: 'auth', category: 'development', userId: 10, project: 'TaskRite' }).map(
        item => item.id,
      ),
    ).toEqual([1]);
  });

  it('builds continuous daily trend buckets including zero-work days', () => {
    const trend = buildContinuousTrend(
      [entry({ id: 1, date: '2026-10-01', hours: 2 }), entry({ id: 2, date: '2026-10-03', hours: 1 })],
      new Date(2026, 9, 1),
      new Date(2026, 9, 7),
    );

    expect(trend).toHaveLength(7);
    expect(trend.map(item => item.date)).toEqual([
      '2026-10-01',
      '2026-10-02',
      '2026-10-03',
      '2026-10-04',
      '2026-10-05',
      '2026-10-06',
      '2026-10-07',
    ]);
    expect(trend.map(item => item.hours)).toEqual([2, 0, 1, 0, 0, 0, 0]);
  });
});
