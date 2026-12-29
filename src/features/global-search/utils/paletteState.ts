import { matchCommands, type PaletteCommand } from './commands';
import type { SearchRecordType, SearchResult } from './searchResults';

export type ResultFilter = 'all' | SearchRecordType;

export type PaletteState = {
  query: string;
  results: SearchResult[];
  filter: ResultFilter;
  loading: boolean;
  /** How many of the record sources could not be read. */
  failureCount: number;
  selectedIndex: number;
};

export type PaletteItem =
  { kind: 'command'; command: PaletteCommand; key: string } | { kind: 'result'; result: SearchResult; key: string };

export const EMPTY_PALETTE: PaletteState = {
  query: '',
  results: [],
  filter: 'all',
  loading: false,
  failureCount: 0,
  selectedIndex: 0,
};

/** Shorter queries only match commands; the record sources would return too much. */
const MIN_RECORD_QUERY_LENGTH = 2;
export const isRecordQuery = (query: string) => query.trim().length >= MIN_RECORD_QUERY_LENGTH;

/** The rows of the list: matching commands first, then the records of the chosen type. */
export function paletteItems(
  { query, results, filter }: Pick<PaletteState, 'query' | 'results' | 'filter'>,
  commands: readonly PaletteCommand[],
): PaletteItem[] {
  const matchedCommands = filter === 'all' ? matchCommands(commands, query) : [];
  const visibleResults = results.filter(result => filter === 'all' || result.type === filter);
  return [
    ...matchedCommands.map(command => ({ kind: 'command' as const, command, key: `command-${command.id}` })),
    ...visibleResults.map(result => ({ kind: 'result' as const, result, key: `${result.type}-${result.id}` })),
  ];
}

/** The highlighted row; an index beyond the end of a shortened list means its last row. */
export const activePaletteItem = (items: PaletteItem[], selectedIndex: number): PaletteItem | undefined =>
  items[Math.min(selectedIndex, Math.max(0, items.length - 1))];

/** Adds a batch of records. The highlighted row stays highlighted even when the batch moves it. */
export function withRecords(
  state: PaletteState,
  { results, failureCount }: Pick<PaletteState, 'results' | 'failureCount'>,
  commands: readonly PaletteCommand[],
): PaletteState {
  const activeKey = activePaletteItem(paletteItems(state, commands), state.selectedIndex)?.key;
  // A filter without any match would hide the records that were found.
  const filter = results.some(result => result.type === state.filter) ? state.filter : 'all';
  const next: PaletteState = { ...state, results, failureCount, filter, loading: false };
  const activeIndex = paletteItems(next, commands).findIndex(item => item.key === activeKey);
  return { ...next, selectedIndex: Math.max(0, activeIndex) };
}

const FILTER_FROM_RESULTS = 6;
/** Filters appear once they save scrolling, and stay while one is active so that it can be removed. */
export const offersFilters = ({ filter, results }: Pick<PaletteState, 'filter' | 'results'>) =>
  filter !== 'all' || (results.length >= FILTER_FROM_RESULTS && new Set(results.map(result => result.type)).size > 1);

/** "3 records · 2 commands"; never "0 results" while commands are listed below. */
export function searchSummary(records: number, commands: number, tr: boolean): string {
  const parts = [`${records} ${tr ? 'kayıt' : records === 1 ? 'record' : 'records'}`];
  if (commands > 0) parts.push(`${commands} ${tr ? 'komut' : commands === 1 ? 'command' : 'commands'}`);
  return parts.join(' · ');
}
