import React from 'react';
import FilterListOutlinedIcon from '@/components/icons/material/FilterListOutlined';
import { translate, translateFor } from '@/i18n';
import { useDirectoryShortcuts } from '../../hooks/useDirectoryShortcuts';
import { useTableDensity } from '../../hooks/useTableDensity';
import type {
  SlaTone,
  StatusInfoMap,
  SupportQueueSummary,
  SupportTicket,
  SupportTicketStatus,
  TicketScope,
  TicketSla,
  TicketSortKey,
} from '../../types';
import SupportDirectoryToolbar from './SupportDirectoryToolbar';
import SupportQueuePagination from './SupportQueuePagination';
import SupportQueueToolbar from './SupportQueueToolbar';
import SupportTicketDirectoryTable from './SupportTicketDirectoryTable';
import SupportTicketListItem from './SupportTicketListItem';

type Props = {
  summary?: SupportQueueSummary | null;
  loadFailed?: boolean;
  totalCountKnown?: boolean;
  variant?: 'queue' | 'directory';
  detailHref?: (id: number) => string;
  onNavigate?: () => void;
  onPreview?: (id: number) => void;
  clearDirectoryFilters?: () => void;
  priorityInfo?: Record<string, { label: string }>;

  activeTab: TicketScope;
  /** Opens a ticket beside the list; used by the compact 'queue' variant only. */
  fetchTicketDetail?: (ticketId: number) => Promise<void>;
  filterPriority: string;
  filterStatuses: SupportTicketStatus[];
  filteredTickets: SupportTicket[];
  formatDateTime: (dateString: string) => string;
  getSlaLabel: (sla?: TicketSla | null) => string;
  getSlaTone: (sla?: TicketSla | null) => SlaTone;
  isDark: boolean;
  loading: boolean;
  locale: string;
  queueDisplayCount: number;
  queuePage: number;
  queueSort: TicketSortKey;
  queueTotalPages: number;
  canGoNextPage?: boolean;
  /** Realtime changes held back so rows do not move under the reader. */
  pendingChanges?: number;
  onShowChanges?: () => void;
  searchTerm: string;
  selectedTicket: SupportTicket | null;
  setActiveTab: React.Dispatch<React.SetStateAction<TicketScope>>;
  setFilterPriority: React.Dispatch<React.SetStateAction<string>>;
  setFilterStatuses: React.Dispatch<React.SetStateAction<SupportTicketStatus[]>>;
  setQueuePage: React.Dispatch<React.SetStateAction<number>>;
  setQueueSort: React.Dispatch<React.SetStateAction<TicketSortKey>>;
  setSearchTerm: React.Dispatch<React.SetStateAction<string>>;
  setShowNewTicketModal: React.Dispatch<React.SetStateAction<boolean>>;
  statusInfo: StatusInfoMap;
  t: (key: string, params?: Record<string, string | number>) => string;
  tickets: SupportTicket[];
  visibleTickets: SupportTicket[];
};

export default function SupportTicketQueuePanel({
  activeTab,
  fetchTicketDetail,
  filterPriority,
  filterStatuses,
  filteredTickets,
  formatDateTime,
  getSlaLabel,
  getSlaTone,
  isDark,
  loading,
  locale,
  queueDisplayCount,
  queuePage,
  queueSort,
  queueTotalPages,
  canGoNextPage = false,
  searchTerm,
  selectedTicket,
  setActiveTab,
  setFilterPriority,
  setFilterStatuses,
  setQueuePage,
  setQueueSort,
  setSearchTerm,
  setShowNewTicketModal,
  statusInfo,
  t,
  visibleTickets,
  summary,
  pendingChanges = 0,
  onShowChanges,
  loadFailed = false,
  totalCountKnown = true,
  variant = 'queue',
  detailHref,
  onNavigate,
  onPreview,
  clearDirectoryFilters,
  priorityInfo,
}: Props) {
  const isTr = locale.toLowerCase().startsWith('tr');
  const isDirectory = variant === 'directory';
  const hasFilters =
    filterStatuses.length > 0 || filterPriority !== 'all' || activeTab !== 'all-tickets' || Boolean(searchTerm.trim());
  const number = new Intl.NumberFormat(locale);

  const clearFilters = () => {
    if (clearDirectoryFilters) {
      clearDirectoryFilters();
      return;
    }
    setActiveTab('all-tickets');
    setQueueSort('recently-updated');
    setFilterStatuses([]);
    setFilterPriority('all');
    setSearchTerm('');
  };

  const directoryLoading = isDirectory && loading;
  const [density, changeDensity] = useTableDensity();
  const rootRef = React.useRef<HTMLElement>(null);
  useDirectoryShortcuts(rootRef, isDirectory, onPreview);

  const matchesText = isDirectory
    ? translate(locale, totalCountKnown ? 'supportWorkspace.pageMatches' : 'supportWorkspace.pageLoaded', {
        visible: number.format(visibleTickets.length),
        total: number.format(queueDisplayCount),
      })
    : `${queueDisplayCount} ${translateFor(isTr, 'ui.supportTicketQueuePanel.requests')}`;
  const settledText = loadFailed ? t('supportWorkspace.queueUnavailable') : matchesText;
  const statusText = loading ? t('supportWorkspace.queueLoading') : settledText;
  const emptyState = hasFilters ? (
    <div className="support-queue-empty">
      <FilterListOutlinedIcon aria-hidden="true" />
      <p>{t('supportWorkspace.emptyFiltered')}</p>
      <button type="button" onClick={clearFilters}>
        {t('supportTickets.filter.clearFilters')}
      </button>
    </div>
  ) : (
    <div className="support-queue-empty">
      <p className="support-queue-empty-title">{t('supportWorkspace.emptyQueue')}</p>
      <p className="support-queue-empty-hint">{t('supportWorkspace.emptyQueueHint')}</p>
      <button type="button" className="support-queue-empty-action" onClick={() => setShowNewTicketModal(true)}>
        {t('supportTickets.newTicket')}
      </button>
    </div>
  );

  return (
    <aside
      ref={rootRef}
      className={`support-ticket-queue ${isDirectory ? 'ticket-directory' : ''} ${selectedTicket ? 'hidden lg:flex' : 'flex'} min-h-0 w-full flex-col ${isDirectory ? '' : 'lg:w-[288px] lg:shrink-0 2xl:w-[304px]'} ${isDirectory ? '' : 'border-slate-200 bg-[#f8fafd] lg:border-r dark:border-slate-800 dark:bg-[#0c1729] dark:lg:border-r'}`}
      aria-label={translateFor(isTr, 'ui.supportTicketQueuePanel.supportQueue')}
    >
      {isDirectory ? (
        <SupportDirectoryToolbar
          locale={locale}
          statusText={statusText}
          summary={summary}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          filterStatuses={filterStatuses}
          setFilterStatuses={setFilterStatuses}
          filterPriority={filterPriority}
          setFilterPriority={setFilterPriority}
          queueSort={queueSort}
          setQueueSort={setQueueSort}
          statusInfo={statusInfo}
          density={density}
          onDensityChange={changeDensity}
          onClearFilters={clearFilters}
        />
      ) : (
        <SupportQueueToolbar
          locale={locale}
          statusText={statusText}
          summary={summary}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          filterStatuses={filterStatuses}
          setFilterStatuses={setFilterStatuses}
          filterPriority={filterPriority}
          setFilterPriority={setFilterPriority}
          queueSort={queueSort}
          setQueueSort={setQueueSort}
          statusInfo={statusInfo}
          onClearFilters={clearFilters}
          onNewTicket={() => setShowNewTicketModal(true)}
          t={t}
        />
      )}

      {isDirectory && pendingChanges > 0 && !loading && !loadFailed && (
        <div className="support-pending-changes" role="status">
          <span>
            {pendingChanges === 1
              ? translate(locale, 'supportDirectory.pendingChangesOne')
              : translate(locale, 'supportDirectory.pendingChanges', { count: number.format(pendingChanges) })}
          </span>
          {onShowChanges && (
            <button type="button" onClick={onShowChanges}>
              {translate(locale, 'supportDirectory.showChanges')}
            </button>
          )}
        </div>
      )}
      {!loadFailed && (
        <div
          className={`min-h-0 flex-1 overflow-auto px-2 py-2 ${isDirectory ? 'support-table-scroll' : ''}`}
          role={isDirectory ? 'region' : 'list'}
          tabIndex={variant === 'directory' && (loading || visibleTickets.length > 0) ? 0 : undefined}
          aria-busy={loading}
          aria-label={t('supportTickets.listAriaLabel')}
        >
          {isDirectory && detailHref && onPreview ? (
            <SupportTicketDirectoryTable
              density={density}
              locale={locale}
              tickets={visibleTickets}
              loading={loading}
              emptyState={emptyState}
              t={t}
              statusInfo={statusInfo}
              priorityInfo={priorityInfo || {}}
              formatDateTime={formatDateTime}
              getSlaLabel={getSlaLabel}
              getSlaTone={getSlaTone}
              detailHref={detailHref}
              onNavigate={onNavigate || (() => undefined)}
              onPreview={onPreview}
              queueSort={queueSort}
              setQueueSort={setQueueSort}
            />
          ) : loading ? (
            <div aria-hidden="true" className="space-y-2 px-2">
              {[0, 1, 2, 3].map(index => (
                <div key={index} className="h-12 animate-pulse rounded-md bg-slate-200 dark:bg-slate-800" />
              ))}
            </div>
          ) : filteredTickets.length === 0 ? (
            emptyState
          ) : (
            <div className="space-y-1">
              {visibleTickets.map(ticket => (
                <SupportTicketListItem
                  key={ticket.id}
                  ticket={ticket}
                  selected={selectedTicket?.id === ticket.id}
                  isDark={isDark}
                  locale={locale}
                  statusLabel={statusInfo[ticket.status]?.label || ticket.status}
                  priorityLabel={priorityInfo?.[ticket.priority]?.label}
                  formatDateTime={formatDateTime}
                  getSlaLabel={getSlaLabel}
                  getSlaTone={getSlaTone}
                  onSelect={() => {
                    void fetchTicketDetail?.(ticket.id);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {!loadFailed && (directoryLoading || queuePage > 1 || queueTotalPages > 1 || canGoNextPage) ? (
        <SupportQueuePagination
          page={queuePage}
          setPage={setQueuePage}
          totalPages={queueTotalPages}
          totalCount={queueDisplayCount}
          totalCountKnown={totalCountKnown}
          canGoNext={canGoNextPage}
          loading={loading}
          keepFocusable={directoryLoading}
          t={t}
        />
      ) : null}
    </aside>
  );
}
