import type { SprintItem } from '@/features/task-management';
import {
  buildBacklogSections,
  isBacklogSection,
  isBacklogSprint,
  sectionPhaseLabel,
  selectPlanningSections,
  sprintStatusLabel,
} from '../backlogSections';

const sprint = (id: number, status: string, name = `Sprint ${id}`) =>
  ({ id, name, status, productId: 1 }) as SprintItem;

describe('isBacklogSprint', () => {
  it('recognises the backlog by its flag or, for older products, by its name', () => {
    expect(isBacklogSprint({ name: 'Pool', isBacklog: true })).toBe(true);
    expect(isBacklogSprint({ name: ' BackLog ', isBacklog: false })).toBe(true);
    expect(isBacklogSprint({ name: 'Backlog cleanup', isBacklog: false })).toBe(false);
  });
});

describe('buildBacklogSections', () => {
  it('puts the backlog first, then sprints by lifecycle and newest first', () => {
    const sections = buildBacklogSections(
      [
        sprint(1, 'completed'),
        sprint(2, 'planned'),
        sprint(3, 'cancelled'),
        sprint(4, 'planned'),
        sprint(5, 'active'),
        sprint(9, 'planned', 'Backlog'),
      ],
      'en',
    );
    expect(sections.map(section => section.id)).toEqual([
      'backlog',
      'sprint-5',
      'sprint-4',
      'sprint-2',
      'sprint-1',
      'sprint-3',
    ]);
    expect(sections[0].sprintId).toBe(9);
  });

  it('always has a backlog section, even before the product has any sprint row', () => {
    const [backlog, ...others] = buildBacklogSections([], 'en');
    expect(backlog).toMatchObject({ id: 'backlog', sprintId: 0, sprint: undefined });
    expect(isBacklogSection(backlog)).toBe(true);
    expect(others).toEqual([]);
  });
});

it('plans running work first and the backlog last, without closed sprints', () => {
  const sections = buildBacklogSections([sprint(1, 'completed'), sprint(2, 'planned'), sprint(3, 'active')], 'en');
  expect(selectPlanningSections(sections).map(section => section.id)).toEqual(['sprint-3', 'sprint-2', 'backlog']);
});

it('shows unknown statuses as they are', () => {
  expect(sprintStatusLabel('active', 'en')).not.toBe('active');
  expect(sprintStatusLabel('Unscheduled', 'en')).toBe('Unscheduled');
});

it('describes the phase of the backlog by the section, not by its sprint row', () => {
  const [backlog, active] = buildBacklogSections([sprint(9, 'active', 'Backlog'), sprint(1, 'active')], 'en');
  expect(sectionPhaseLabel(backlog, 'en')).not.toBe(sectionPhaseLabel(active, 'en'));
});
