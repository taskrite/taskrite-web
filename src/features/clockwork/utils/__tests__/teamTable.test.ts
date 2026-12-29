import { formatDelta, selectMembers, type TeamMember } from '../teamTable';
import { groupRows, tablePage } from '../tablePage';

const member = (developer: string, hours: number, billableHours = 0): TeamMember => ({
  developer,
  hours,
  billableHours,
  nonBillableHours: hours - billableHours,
  worklogCount: 1,
  projects: [],
  categories: [],
});
const team = [member('Cem', 20, 20), member('Ada', 40, 10), member('Bora', 50), member('Deniz', 20)];
const options = {
  query: '',
  utilization: 'all' as const,
  sort: { key: 'hours' as const, dir: -1 as const },
  capacity: 40,
  locale: 'en',
  roleOf: (person: TeamMember) => (person.developer === 'Ada' ? 'QA' : 'Developer'),
  deltaOf: () => 0,
};
const names = (rows: TeamMember[]) => rows.map(row => row.developer);

it('sorts by a figure and breaks ties by name', () => {
  expect(names(selectMembers(team, options))).toEqual(['Bora', 'Ada', 'Cem', 'Deniz']);
  expect(names(selectMembers(team, { ...options, sort: { key: 'billable', dir: 1 } }))).toEqual([
    'Bora',
    'Deniz',
    'Ada',
    'Cem',
  ]);
});

it('searches names and roles, and filters by utilization', () => {
  expect(names(selectMembers(team, { ...options, query: ' qa ' }))).toEqual(['Ada']);
  expect(names(selectMembers(team, { ...options, utilization: 'under' }))).toEqual(['Cem', 'Deniz']);
  expect(names(selectMembers(team, { ...options, utilization: 'over' }))).toEqual(['Bora']);
  // Without a capacity nobody can be under or over it.
  expect(selectMembers(team, { ...options, utilization: 'under', capacity: 0 })).toHaveLength(4);
});

it('shows a change with its sign', () => {
  expect([1.5, -0.75, 0.001].map(formatDelta)).toEqual(['+1:30', '−0:45', '0:00']);
});

it('falls back to the last page when filtering shortens the list', () => {
  const rows = Array.from({ length: 12 }, (_, index) => index);
  expect(tablePage(rows, 5)).toEqual({ page: 1, pageCount: 2, rows: [10, 11], from: 11, to: 12 });
  expect(tablePage([], 0)).toEqual({ page: 0, pageCount: 1, rows: [], from: 0, to: 0 });
});

it('sorts groups by name and keeps the order inside them', () => {
  expect(groupRows(['b2', 'a2', 'b1'], value => value[0])).toEqual([
    ['a', ['a2']],
    ['b', ['b2', 'b1']],
  ]);
});
