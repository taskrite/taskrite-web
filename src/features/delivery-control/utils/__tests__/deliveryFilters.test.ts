import { activeFilters, DEFAULT_FILTERS, isNarrowed, signalFilterLabelKey, toDeliveryQuery } from '../deliveryFilters';

describe('toDeliveryQuery', () => {
  it('asks for everything by default', () => {
    expect(toDeliveryQuery(DEFAULT_FILTERS, 1, 20)).toEqual({
      dueWindowDays: 3,
      page: 1,
      pageSize: 20,
      workType: 'all',
      signal: 'all',
      quickView: 'all',
      search: '',
      priority: 'all',
    });
  });

  it('turns the tab into a work type, or into a signal unless one is chosen', () => {
    expect(toDeliveryQuery({ ...DEFAULT_FILTERS, tab: 'tickets' }, 1, 20).workType).toBe('ticket');
    expect(toDeliveryQuery({ ...DEFAULT_FILTERS, tab: 'attention' }, 1, 20).signal).toBe('attention');
    expect(toDeliveryQuery({ ...DEFAULT_FILTERS, tab: 'attention', signal: 'stale' }, 1, 20).signal).toBe('stale');
  });
});

it('lists the filters that differ from the default, blank searches excluded', () => {
  expect(activeFilters({ ...DEFAULT_FILTERS, search: '  ' })).toEqual([]);
  expect(activeFilters({ ...DEFAULT_FILTERS, dueWindowDays: 7, search: 'pay', quickView: 'week' })).toEqual([
    'quickView',
    'search',
    'dueWindowDays',
  ]);
});

it('counts the work tab as narrowing although it has no chip', () => {
  expect(isNarrowed(DEFAULT_FILTERS)).toBe(false);
  expect(isNarrowed({ ...DEFAULT_FILTERS, tab: 'tasks' })).toBe(true);
});

it('names the filter options that are not plain signals', () => {
  expect(signalFilterLabelKey('risk')).toBe('deliveryWave.riskUnion');
  expect(signalFilterLabelKey('dueSoon')).toBe('deliveryWorkspace.dueSoonSignal');
});
