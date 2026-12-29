import React from 'react';
import AddOutlinedIcon from '@/components/icons/material/AddOutlined';
import CloseOutlinedIcon from '@/components/icons/material/CloseOutlined';
import SearchOutlinedIcon from '@/components/icons/material/SearchOutlined';
import TuneOutlinedIcon from '@/components/icons/material/TuneOutlined';
import { translate, translateFor } from '@/i18n';
import {
  SUPPORT_TICKET_STATUSES,
  type StatusInfoMap,
  type SupportQueueSummary,
  type SupportTicketStatus,
  type TicketScope,
  type TicketSortKey,
} from '../../types';

const QUICK_SCOPES: TicketScope[] = [
  'all-tickets',
  'assigned-to-me',
  'unassigned',
  'awaiting-my-response',
  'sla-at-risk',
];
const MORE_SCOPES: TicketScope[] = ['department-tickets', 'my-tickets', 'open-tickets', 'resolved-today'];
const SORTS: TicketSortKey[] = ['recently-updated', 'oldest-waiting', 'highest-priority', 'sla-risk', 'newest-created'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const FIELD_CLASS =
  'w-full rounded-md border px-2.5 py-2 text-[13px] outline-none focus:border-blue-500 border-tr-border bg-tr-surface text-tr-text-primary';

function scopeCounts(summary?: SupportQueueSummary | null): Partial<Record<TicketScope, number>> {
  if (!summary) return {};
  return {
    'all-tickets': summary.totalCount,
    'assigned-to-me': summary.assignedToMe,
    unassigned: summary.unassigned,
    'awaiting-my-response': summary.awaitingResponse,
    'sla-at-risk': summary.slaAtRisk,
  };
}

type Props = {
  locale: string;
  statusText: string;
  summary?: SupportQueueSummary | null;
  activeTab: TicketScope;
  setActiveTab: React.Dispatch<React.SetStateAction<TicketScope>>;
  searchTerm: string;
  setSearchTerm: React.Dispatch<React.SetStateAction<string>>;
  filterStatuses: SupportTicketStatus[];
  setFilterStatuses: React.Dispatch<React.SetStateAction<SupportTicketStatus[]>>;
  filterPriority: string;
  setFilterPriority: React.Dispatch<React.SetStateAction<string>>;
  queueSort: TicketSortKey;
  setQueueSort: React.Dispatch<React.SetStateAction<TicketSortKey>>;
  statusInfo: StatusInfoMap;
  onClearFilters: () => void;
  onNewTicket: () => void;
  t: (key: string, params?: Record<string, string | number>) => string;
};

/** Search, scopes and filters of the compact queue shown beside a ticket. */
export default function SupportQueueToolbar({
  locale,
  statusText,
  summary,
  activeTab,
  setActiveTab,
  searchTerm,
  setSearchTerm,
  filterStatuses,
  setFilterStatuses,
  filterPriority,
  setFilterPriority,
  queueSort,
  setQueueSort,
  statusInfo,
  onClearFilters,
  onNewTicket,
  t,
}: Props) {
  const isTr = locale.toLowerCase().startsWith('tr');
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const filtersRef = React.useRef<HTMLDivElement | null>(null);
  const moreRef = React.useRef<HTMLDivElement | null>(null);
  const counts = scopeCounts(summary);
  const scopeLabel = (scope: TicketScope) => translate(locale, `supportOperations.scopes.${scope}`);
  const inMoreQueues = MORE_SCOPES.includes(activeTab);
  const moreQueuesLabel = inMoreQueues
    ? scopeLabel(activeTab)
    : translateFor(isTr, 'ui.supportTicketQueuePanel.moreQueues');
  const activeFilterCount =
    filterStatuses.length + Number(filterPriority !== 'all') + Number(activeTab !== 'all-tickets');

  React.useEffect(() => {
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!filtersRef.current?.contains(event.target as Node)) setFiltersOpen(false);
      if (!moreRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const openButton = document.activeElement
        ?.closest('.queue-extra')
        ?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]');
      setFiltersOpen(false);
      setMoreOpen(false);
      openButton?.focus();
    };
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  return (
    <div className="queue-toolbar shrink-0 border-b px-3 pb-3 pt-3 border-tr-border">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-tr-text-primary">
            {translateFor(isTr, 'ui.supportTicketQueuePanel.supportQueue2')}
          </h2>
          <p className="mt-0.5 text-xs text-tr-text-tertiary" aria-live="polite">
            {statusText}
          </p>
        </div>
        <button
          type="button"
          onClick={onNewTicket}
          className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white hover:bg-blue-700"
          aria-label={t('supportTickets.newTicket')}
          title={t('supportTickets.newTicket')}
        >
          <AddOutlinedIcon fontSize="small" />
        </button>
      </div>

      <div className="queue-search relative mt-3">
        <SearchOutlinedIcon className="pointer-events-none absolute left-2.5 top-2.5 text-[18px] text-tr-text-tertiary" />
        <input
          type="search"
          value={searchTerm}
          onChange={event => setSearchTerm(event.target.value)}
          placeholder={translateFor(isTr, 'ui.supportTicketQueuePanel.searchRequests')}
          aria-label={t('supportTickets.search') || 'Search tickets'}
          className={`${FIELD_CLASS} h-9 pl-9 pr-9`}
        />
        {searchTerm ? (
          <button
            type="button"
            onClick={() => setSearchTerm('')}
            className="absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded text-tr-text-tertiary hover:bg-tr-surface-hover"
            aria-label={translateFor(isTr, 'ui.supportTicketQueuePanel.clearSearch')}
          >
            <CloseOutlinedIcon className="text-[15px]" />
          </button>
        ) : null}
      </div>

      <div
        className="queue-scopes mt-3 flex min-w-0 items-center gap-1 overflow-x-auto pb-1"
        role="group"
        aria-label={translateFor(isTr, 'ui.supportTicketQueuePanel.queueView')}
      >
        {QUICK_SCOPES.map(scope => (
          <button
            key={scope}
            type="button"
            onClick={() => setActiveTab(scope)}
            aria-pressed={activeTab === scope}
            className={`shrink-0 rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors ${
              activeTab === scope
                ? 'bg-blue-600 text-white'
                : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
            }`}
          >
            {scopeLabel(scope)}
            {counts[scope] != null ? <span className="ml-1 tabular-nums">{counts[scope]}</span> : null}
          </button>
        ))}
      </div>

      <div className="queue-extra mt-2 flex items-center justify-between gap-2">
        <div ref={moreRef} className="relative min-w-0">
          <button
            type="button"
            onClick={() => setMoreOpen(open => !open)}
            aria-expanded={moreOpen}
            aria-label={moreQueuesLabel}
            className={`truncate rounded-md px-2 py-1.5 text-xs font-medium ${inMoreQueues ? 'bg-tr-information-background text-tr-information-text' : 'text-tr-text-secondary hover:bg-tr-surface-hover'}`}
          >
            {moreQueuesLabel}
          </button>
          {moreOpen ? (
            <div className="absolute left-0 top-8 z-30 w-48 rounded-md border p-1 shadow-lg border-tr-border bg-tr-surface">
              {MORE_SCOPES.map(scope => (
                <button
                  key={scope}
                  type="button"
                  aria-current={activeTab === scope ? 'true' : undefined}
                  onClick={() => {
                    setActiveTab(scope);
                    setMoreOpen(false);
                  }}
                  className={`block w-full rounded px-2 py-2 text-left text-xs ${activeTab === scope ? 'bg-tr-information-background text-tr-information-text' : 'text-tr-text-secondary hover:bg-tr-surface-hover'}`}
                >
                  {scopeLabel(scope)}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <div ref={filtersRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setFiltersOpen(open => !open)}
            aria-expanded={filtersOpen}
            aria-label={translateFor(isTr, 'ui.supportTicketQueuePanel.advancedFilters')}
            title={translateFor(isTr, 'ui.supportTicketQueuePanel.advancedFilters')}
            className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium ${filtersOpen || activeFilterCount ? 'text-blue-600 dark:text-blue-300' : 'text-slate-600 hover:bg-white dark:text-slate-400 dark:hover:bg-slate-800'}`}
          >
            <TuneOutlinedIcon className="text-[17px]" />
            {activeFilterCount || null}
          </button>
          {filtersOpen ? (
            <div className="absolute right-0 top-9 z-30 w-[min(288px,calc(100vw-32px))] rounded-md border p-3 shadow-xl border-tr-border bg-tr-surface">
              <div className="flex items-center justify-between gap-2">
                <strong className="text-xs text-tr-text-primary">
                  {translateFor(isTr, 'ui.supportTicketQueuePanel.filters')}
                </strong>
                <button
                  type="button"
                  onClick={() => setFiltersOpen(false)}
                  aria-label={translateFor(isTr, 'ui.supportTicketQueuePanel.closeFilters')}
                >
                  <CloseOutlinedIcon className="text-[16px]" />
                </button>
              </div>
              <fieldset className="mt-3">
                <legend className="mb-2 text-[11px] font-semibold text-tr-text-secondary">
                  {t('supportTickets.filter.status')}
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  {SUPPORT_TICKET_STATUSES.map(status => (
                    <label key={status} className="flex items-center gap-1.5 text-xs text-tr-text-secondary">
                      <input
                        type="checkbox"
                        checked={filterStatuses.includes(status)}
                        onChange={() =>
                          setFilterStatuses(current =>
                            current.includes(status) ? current.filter(item => item !== status) : [...current, status],
                          )
                        }
                        className="accent-blue-600"
                      />
                      {statusInfo[status]?.label || status}
                    </label>
                  ))}
                </div>
              </fieldset>
              <label className="mt-3 block text-[11px] font-semibold text-tr-text-secondary">
                {t('supportTickets.filter.priority')}
                <select
                  value={filterPriority}
                  onChange={event => setFilterPriority(event.target.value)}
                  className={`mt-1 ${FIELD_CLASS}`}
                >
                  <option value="all">{t('supportTickets.filter.priorityAll')}</option>
                  {PRIORITIES.map(priority => (
                    <option key={priority} value={priority}>
                      {t(`supportTickets.priorityLabels.${priority}`)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="mt-3 block text-[11px] font-semibold text-tr-text-secondary">
                {translateFor(isTr, 'ui.supportTicketQueuePanel.sort')}
                <select
                  value={queueSort}
                  onChange={event => setQueueSort(event.target.value as TicketSortKey)}
                  className={`mt-1 ${FIELD_CLASS}`}
                >
                  {SORTS.map(sort => (
                    <option key={sort} value={sort}>
                      {translate(locale, `supportOperations.sorts.${sort}`)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={onClearFilters}
                className="mt-3 text-xs font-medium text-blue-600 hover:underline dark:text-blue-300"
              >
                {t('supportTickets.filter.clearFilters')}
              </button>
            </div>
          ) : null}
        </div>
      </div>
      {activeFilterCount || searchTerm ? (
        <div className="ticket-active-filters mt-2 flex flex-wrap items-center gap-1">
          {searchTerm ? (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="inline-flex max-w-full items-center gap-1 rounded px-1.5 py-1 text-[11px] bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              <span className="truncate">
                {translateFor(isTr, 'ui.supportTicketQueuePanel.search')}: {searchTerm}
              </span>
              <CloseOutlinedIcon className="text-[12px]" />
            </button>
          ) : null}
          {filterStatuses.map(status => (
            <button
              key={status}
              type="button"
              onClick={() => setFilterStatuses(current => current.filter(item => item !== status))}
              className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {statusInfo[status]?.label || status}
              <CloseOutlinedIcon className="text-[12px]" />
            </button>
          ))}
          {filterPriority !== 'all' ? (
            <button
              type="button"
              onClick={() => setFilterPriority('all')}
              className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-[11px] bg-white text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {t(`supportTickets.priorityLabels.${filterPriority}`)}
              <CloseOutlinedIcon className="text-[12px]" />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClearFilters}
            className="ml-auto px-1 py-1 text-[11px] font-semibold text-blue-700 dark:text-blue-300"
          >
            {t('supportTickets.filter.clearFilters')}
          </button>
        </div>
      ) : null}
    </div>
  );
}
