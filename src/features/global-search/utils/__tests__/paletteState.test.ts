import type { PaletteCommand } from '../commands';
import {
  activePaletteItem,
  EMPTY_PALETTE,
  isRecordQuery,
  offersFilters,
  paletteItems,
  searchSummary,
  withRecords,
  type PaletteState,
} from '../paletteState';
import type { SearchRecordType, SearchResult } from '../searchResults';

const command = {
  id: 'create-task',
  label: 'Create task',
  hint: '',
  keywords: [],
  href: '/x',
} as unknown as PaletteCommand;
const record = (type: SearchRecordType, id: number): SearchResult => ({ id, type, title: `${type} ${id}`, url: '' });
const state = (changes: Partial<PaletteState>): PaletteState => ({ ...EMPTY_PALETTE, query: 'create', ...changes });
const keys = (value: PaletteState) => paletteItems(value, [command]).map(item => item.key);

it('needs two characters, blanks excluded, to search records', () => {
  expect(isRecordQuery(' a ')).toBe(false);
  expect(isRecordQuery('ab')).toBe(true);
});

describe('paletteItems', () => {
  const results = [record('task', 1), record('ticket', 1)];

  it('lists commands above records', () => {
    expect(keys(state({ results }))).toEqual(['command-create-task', 'task-1', 'ticket-1']);
  });

  it('shows only the records of a chosen type', () => {
    expect(keys(state({ results, filter: 'ticket' }))).toEqual(['ticket-1']);
  });
});

it('highlights the last row when the list became shorter than the index', () => {
  const items = paletteItems(state({ results: [record('task', 1)] }), [command]);
  expect(activePaletteItem(items, 9)?.key).toBe('task-1');
  expect(activePaletteItem([], 0)).toBeUndefined();
});

describe('withRecords', () => {
  it('keeps the highlighted row highlighted when new records move it', () => {
    const before = state({ results: [record('ticket', 5)], selectedIndex: 1, loading: true });
    const after = withRecords(before, { results: [record('task', 1), record('ticket', 5)], failureCount: 1 }, [
      command,
    ]);
    expect(after).toMatchObject({ selectedIndex: 2, failureCount: 1, loading: false });
  });

  it('returns to the first row when the highlighted record is gone', () => {
    const before = state({ results: [record('ticket', 5)], selectedIndex: 1 });
    expect(withRecords(before, { results: [record('task', 1)], failureCount: 0 }, [command]).selectedIndex).toBe(0);
  });

  it('drops a filter that would hide every record', () => {
    const before = state({ results: [record('ticket', 5)], filter: 'ticket' });
    expect(withRecords(before, { results: [record('task', 1)], failureCount: 0 }, []).filter).toBe('all');
    expect(withRecords(before, { results: [record('ticket', 6)], failureCount: 0 }, []).filter).toBe('ticket');
  });
});

it('offers type filters for long mixed lists and while one is active', () => {
  const mixed = [1, 2, 3, 4, 5].map(id => record('task', id)).concat(record('todo', 1));
  expect(offersFilters({ filter: 'all', results: mixed })).toBe(true);
  expect(offersFilters({ filter: 'all', results: mixed.slice(1) })).toBe(false);
  expect(offersFilters({ filter: 'all', results: mixed.map((_, id) => record('task', id)) })).toBe(false);
  expect(offersFilters({ filter: 'task', results: [] })).toBe(true);
});

it('summarises records and commands with the right plural', () => {
  expect(searchSummary(1, 0, false)).toBe('1 record');
  expect(searchSummary(3, 1, false)).toBe('3 records · 1 command');
  expect(searchSummary(3, 2, true)).toBe('3 kayıt · 2 komut');
});
