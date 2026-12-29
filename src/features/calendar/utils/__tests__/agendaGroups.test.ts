import type { CalendarAgendaItem } from '../../types';
import { groupAgendaItems } from '../agendaGroups';
import { buildCalendarCopy } from '../copy';

const copy = buildCalendarCopy('en');
const item = (id: number, startDateTime: string): CalendarAgendaItem => ({
  source: 'event',
  id,
  title: `Item ${id}`,
  startDateTime,
  allDay: false,
  type: 'Meeting',
  isTaskBacked: false,
});

describe('groupAgendaItems', () => {
  beforeEach(() => jest.useFakeTimers('modern').setSystemTime(new Date(2026, 10, 18, 12)));
  afterEach(() => jest.useRealTimers());

  it('groups by start day in chronological order and names today and tomorrow', () => {
    const groups = groupAgendaItems(
      [
        item(3, '2026-11-25T09:00:00'),
        item(2, '2026-11-18T15:00:00'),
        item(4, '2026-11-19T08:00:00'),
        item(1, '2026-11-18T08:00:00'),
      ],
      copy,
    );

    expect(groups.map(group => group.key)).toEqual(['2026-11-18', '2026-11-19', '2026-11-25']);
    expect(groups[0].items.map(entry => entry.id)).toEqual([1, 2]);
    expect(groups[0].label.startsWith(`${copy.today} · `)).toBe(true);
    expect(groups[1].label.startsWith(`${copy.tomorrow} · `)).toBe(true);
    expect(groups[2].label).not.toContain('·');
  });

  it('keeps items without a valid date in one group', () => {
    const groups = groupAgendaItems([item(1, ''), item(2, 'not a date')], copy);

    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({ key: 'unscheduled', label: copy.noDueDate });
  });

  it('does not reorder the list it was given', () => {
    const items = [item(2, '2026-11-20T09:00:00'), item(1, '2026-11-18T09:00:00')];
    groupAgendaItems(items, copy);
    expect(items.map(entry => entry.id)).toEqual([2, 1]);
  });
});
