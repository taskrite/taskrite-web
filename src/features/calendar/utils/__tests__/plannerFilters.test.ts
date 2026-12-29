import { buildCalendarCopy } from '../copy';
import {
  buildFilterChips,
  NO_FILTERS,
  readPlannerFilters,
  toCalendarFilter,
  writePlannerFilters,
  type PlannerFilters,
} from '../plannerFilters';

const copy = buildCalendarCopy('en');
const filtered: PlannerFilters = {
  ...NO_FILTERS,
  search: 'budget',
  eventType: 'Focus',
  includeAssignedTasks: false,
};

describe('planner filters in the URL', () => {
  it('reads back what it wrote', () => {
    const params = new URLSearchParams();
    writePlannerFilters(params, filtered);

    expect(params.toString()).toBe('search=budget&type=Focus&assigned=0');
    expect(readPlannerFilters(params)).toEqual(filtered);
  });

  it('removes its own parameters when nothing is filtered and leaves the others', () => {
    const params = new URLSearchParams('view=week&search=x&my=0&department=0');
    writePlannerFilters(params, NO_FILTERS);
    expect(params.toString()).toBe('view=week');
  });

  it('shows every calendar unless it is switched off', () => {
    expect(readPlannerFilters(new URLSearchParams())).toEqual(NO_FILTERS);
    expect(readPlannerFilters(new URLSearchParams('my=1')).includeMyEvents).toBe(true);
  });
});

it('sends only the filters that are set', () => {
  const range = { start: new Date(Date.UTC(2026, 10, 1)), end: new Date(Date.UTC(2026, 10, 30)) };

  expect(toCalendarFilter(3, range, filtered, 'month')).toEqual({
    productId: 3,
    startDate: '2026-11-01T00:00:00.000Z',
    endDate: '2026-11-30T00:00:00.000Z',
    includeMyEvents: true,
    includeAssignedTasks: false,
    includeDepartmentEvents: true,
    search: 'budget',
    priorities: [],
    statuses: [],
    eventTypes: ['Focus'],
    view: 'month',
  });
});

it('offers one chip per filter that hides something', () => {
  expect(buildFilterChips(NO_FILTERS, copy)).toEqual([]);
  expect(buildFilterChips(filtered, copy).map(chip => chip.key)).toEqual([
    'search',
    'eventType',
    'includeAssignedTasks',
  ]);
});
