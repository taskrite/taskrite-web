import { findNextSprints, findOverlappingSprints, suggestSprintDraft } from '../sprintPlanningModel';
import {
  buildWorkload,
  getSprintEndDate,
  summarizeSprintTasks,
  buildSprintCapacity,
  validateSprintDraft,
  sprintDraftErrors,
} from '../sprintPlanningModel';
import {
  buildCalendarSprints,
  buildCalendarViewTicks,
  buildSprintCalendarRange,
  getOverlappingSprints,
  parseSprintDate,
} from '../sprintCalendarModel';
import type { SprintItem, TaskItem } from '@/features/task-management';

describe('sprint planning calculations', () => {
  it('calculates inclusive durations across month, year and leap-day boundaries', () => {
    expect(getSprintEndDate('2026-12-28', 2, '')).toBe('2027-01-10');
    expect(getSprintEndDate('2028-02-26', 1, '')).toBe('2028-03-03');
    expect(getSprintEndDate('', 2, '')).toBe('');
    expect(getSprintEndDate('2026-02-30', 2, '')).toBe('');
    expect(getSprintEndDate('2026-01-01', 'custom', '2026-01-03')).toBe('2026-01-03');
    expect(parseSprintDate('2026-02-29')).toBeNull();
  });

  it('counts completed points using the product workflow and retains unestimated tasks', () => {
    const tasks = [
      { id: 1, status: 'review', storyPoints: 5, assignee: 'Ada', assigneeId: 1 },
      { id: 2, status: 'production', storyPoints: 3, assignee: 'Ada', assigneeId: 2 },
      { id: 3, status: 'todo', storyPoints: null, assignee: '' },
    ] as TaskItem[];
    expect(summarizeSprintTasks(tasks, task => task.status === 'review')).toEqual({
      total: 3,
      completed: 1,
      incomplete: 2,
      totalPoints: 8,
      completedPoints: 5,
      incompletePoints: 3,
      unestimated: 1,
      progress: 33,
      overdue: 0,
    });
    expect(buildWorkload(tasks)).toEqual([
      { key: 'assignee:1', name: 'Ada', count: 1, points: 5 },
      { key: 'assignee:2', name: 'Ada', count: 1, points: 3 },
      { key: 'name:Atanmamış', name: 'Atanmamış', count: 1, points: 0 },
    ]);
  });

  it('identifies inclusive overlaps and calendar-aligned weekly and monthly ticks', () => {
    const sprints = buildCalendarSprints(
      [
        { id: 1, name: 'A', startDate: '2026-01-28', endDate: '2026-02-02' },
        { id: 2, name: 'B', startDate: '2026-02-02', endDate: '2026-02-10' },
        { id: 3, name: 'Missing' },
      ] as SprintItem[],
      new Date('2026-02-01T00:00:00'),
    );
    expect(getOverlappingSprints(sprints[0], sprints).map(item => item.sprint.id)).toEqual([2]);
    expect(getOverlappingSprints(sprints[2], sprints)).toEqual([]);
    const range = buildSprintCalendarRange(sprints);
    expect(
      buildCalendarViewTicks(range, 'week')
        .slice(1)
        .map(date => date.getDay()),
    ).toEqual([1, 1]);
    expect(
      buildCalendarViewTicks(range, 'month')
        .slice(1)
        .map(date => date.getDate()),
    ).toEqual([1]);
  });
});

it('does not confuse capacity with completion or infer utilization from partial or missing targets', () => {
  expect(buildSprintCapacity(40, 30, true)).toEqual({ target: 40, utilization: 75 });
  expect(buildSprintCapacity(20, 30, true).utilization).toBe(150);
  expect(buildSprintCapacity(40, 30, false).utilization).toBeNull();
  expect(buildSprintCapacity(null, 30, true).utilization).toBeNull();
  expect(buildSprintCapacity(0, 30, true).utilization).toBeNull();
});

it('identifies the invalid sprint draft field without changing inclusive start/end rules', () => {
  const draft = { name: 'Sprint', startDate: '2026-11-19', capacityPoints: '' };
  expect(validateSprintDraft({ ...draft, name: ' ' }, '2026-11-19')).toBe('name');
  expect(validateSprintDraft({ ...draft, startDate: '2026-02-30' }, '2026-11-19')).toBe('start');
  expect(validateSprintDraft(draft, '2026-11-18')).toBe('end');
  expect(validateSprintDraft({ ...draft, capacityPoints: '-1' }, '2026-11-19')).toBe('capacity');
  expect(validateSprintDraft(draft, '2026-11-19')).toBeNull();
});

test('sprintDraftErrors reports every invalid field so the form can mark them together', () => {
  expect(sprintDraftErrors({ name: ' ', startDate: '', capacityPoints: '-1' }, '')).toEqual([
    'name',
    'start',
    'capacity',
  ]);
  expect(sprintDraftErrors({ name: 'S1', startDate: '2026-12-10', capacityPoints: '' }, '2026-12-01')).toEqual(['end']);
  expect(sprintDraftErrors({ name: 'S1', startDate: '2026-12-01', capacityPoints: '8' }, '2026-12-14')).toEqual([]);
});

describe('new sprint draft', () => {
  const sprints = [
    { id: 1, productId: 1, name: 'Backlog', status: 'planned', isBacklog: true },
    {
      id: 2,
      productId: 1,
      name: 'Sprint 1 - QA',
      status: 'completed',
      startDate: '2026-12-04',
      endDate: '2026-12-17',
      capacityPoints: 8,
    },
    {
      id: 3,
      productId: 1,
      name: 'Sprint 2',
      status: 'active',
      startDate: '2026-12-04',
      endDate: '2026-12-17',
      capacityPoints: 10,
    },
    { id: 4, productId: 1, name: 'Sprint 3', status: 'planned', startDate: '2026-12-18', endDate: '2026-12-31' },
  ] as SprintItem[];

  it('suggests the next name, the day after the last sprint and the latest capacity', () => {
    expect(suggestSprintDraft(sprints, new Date(2026, 11, 5))).toEqual({
      name: 'Sprint 4',
      startDate: '2027-01-01',
      capacityPoints: '10',
    });
  });

  it('starts today when every sprint has already ended, and handles a product without sprints', () => {
    expect(suggestSprintDraft(sprints, new Date(2027, 1, 3)).startDate).toBe('2027-02-03');
    expect(suggestSprintDraft([], new Date(2026, 11, 5))).toEqual({
      name: 'Sprint 1',
      startDate: '2026-12-05',
      capacityPoints: '',
    });
  });

  it('lists open sprints whose dates overlap, ignoring completed sprints and the backlog', () => {
    expect(findOverlappingSprints(sprints, '2026-12-10', '2026-12-23').map(s => s.name)).toEqual([
      'Sprint 2',
      'Sprint 3',
    ]);
    expect(findOverlappingSprints(sprints, '2027-01-01', '2027-01-14')).toEqual([]);
    expect(findOverlappingSprints(sprints, '2026-12-10', '')).toEqual([]);
  });
});

describe('findNextSprints', () => {
  const planned = (id: number, startDate?: string) => ({ id, name: `Sprint ${id}`, startDate }) as SprintItem;
  const sprints = [planned(1, '2026-07-01'), planned(2, '2026-06-15'), planned(3, '2026-05-01'), planned(4)];

  it('suggests the first dated sprint after the completed one and also offers undated ones', () => {
    const { suggested, candidates } = findNextSprints({ ...planned(9), endDate: '2026-06-14' }, sprints);
    expect(suggested?.id).toBe(2);
    expect(candidates.map(sprint => sprint.id)).toEqual([1, 2, 4]);
  });

  it('offers every planned sprint when the completed one has no end date', () => {
    expect(findNextSprints(planned(9), sprints).candidates).toHaveLength(4);
    expect(findNextSprints(planned(9), []).suggested).toBeNull();
  });
});
