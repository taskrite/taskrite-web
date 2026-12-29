import type { DeliveryQuery } from '../api/deliveryControlApi';
import { deliverySignalKeys, type RiskSignal } from './riskModel';

export type WorkTab = 'all' | 'tasks' | 'tickets' | 'attention';
/** `risk` is the union of every signal that puts work at risk. */
export type SignalFilter = 'all' | 'risk' | RiskSignal;

export type DeliveryFilters = {
  dueWindowDays: number;
  tab: WorkTab;
  signal: SignalFilter;
  quickView: string;
  priority: string;
  search: string;
};

export const DEFAULT_FILTERS: DeliveryFilters = {
  dueWindowDays: 3,
  tab: 'all',
  signal: 'all',
  quickView: 'all',
  priority: 'all',
  search: '',
};

const TAB_WORK_TYPES: Partial<Record<WorkTab, string>> = { tasks: 'task', tickets: 'ticket' };

export function toDeliveryQuery(filters: DeliveryFilters, page: number, pageSize: number): DeliveryQuery {
  const { tab, signal, dueWindowDays, quickView, search, priority } = filters;
  return {
    dueWindowDays,
    page,
    pageSize,
    workType: TAB_WORK_TYPES[tab] ?? 'all',
    signal: tab === 'attention' && signal === 'all' ? 'attention' : signal,
    quickView,
    search,
    priority,
  };
}

const SIGNAL_FILTER_LABEL_KEYS: Partial<Record<SignalFilter, string>> = {
  all: 'deliveryWorkspace.signalAll',
  risk: 'deliveryWave.riskUnion',
  overdue: 'deliveryWorkspace.overdue',
  onTrack: 'deliveryWave.noVerifiedSignal',
};

export const signalFilterLabelKey = (signal: SignalFilter): string =>
  SIGNAL_FILTER_LABEL_KEYS[signal] ?? deliverySignalKeys(signal as RiskSignal).label;

export const quickViewLabelKey = (view: string) => `deliveryWorkspace.${view === 'risk' ? 'atRisk' : view}`;

/** Filters shown as removable chips, in display order. The work tab is not one: its button stays visible. */
const CHIP_FILTERS = ['quickView', 'search', 'priority', 'signal', 'dueWindowDays'] as const;
export type ChipFilter = (typeof CHIP_FILTERS)[number];

export const activeFilters = (filters: DeliveryFilters): ChipFilter[] =>
  CHIP_FILTERS.filter(key =>
    key === 'search' ? Boolean(filters.search.trim()) : filters[key] !== DEFAULT_FILTERS[key],
  );

/** True when the list may leave work out. */
export const isNarrowed = (filters: DeliveryFilters) => filters.tab !== 'all' || activeFilters(filters).length > 0;
