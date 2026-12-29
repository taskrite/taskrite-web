import React from 'react';
import CloseOutlinedIcon from '@/components/icons/material/CloseOutlined';
import ExpandMoreOutlinedIcon from '@/components/icons/material/ExpandMoreOutlined';
import SearchOutlinedIcon from '@/components/icons/material/SearchOutlined';
import DensityMediumOutlinedIcon from '@/components/icons/material/DensityMediumOutlined';
import DensitySmallOutlinedIcon from '@/components/icons/material/DensitySmallOutlined';
import { translate } from '@/i18n';
import { SUPPORT_TICKET_STATUSES } from '../../types';
import type { SupportQueueSummary, SupportTicket, TicketScope, TicketSortKey } from '../../types';

type TicketStatus = SupportTicket['status'];
export type SupportTableDensity = 'comfortable' | 'compact';

/** Ownership views live here; status-style views (open, awaiting, SLA risk, resolved today) are the KPI cards above. */
const DIRECTORY_VIEW_SCOPES: TicketScope[] = [
  'all-tickets',
  'assigned-to-me',
  'unassigned',
  'my-tickets',
  'department-tickets',
];
const SORTS: TicketSortKey[] = ['recently-updated', 'oldest-waiting', 'highest-priority', 'sla-risk', 'newest-created'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'] as const;

type Props = {
  locale: string;
  statusText: React.ReactNode;
  summary?: SupportQueueSummary | null;
  activeTab: TicketScope;
  setActiveTab: (scope: TicketScope) => void;
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  filterStatuses: TicketStatus[];
  setFilterStatuses: React.Dispatch<React.SetStateAction<TicketStatus[]>>;
  filterPriority: string;
  setFilterPriority: (value: string) => void;
  queueSort: TicketSortKey;
  setQueueSort: (value: TicketSortKey) => void;
  statusInfo: Record<string, { label: string }>;
  density: SupportTableDensity;
  onDensityChange: (density: SupportTableDensity) => void;
  onClearFilters: () => void;
};

export default function SupportDirectoryToolbar({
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
  density,
  onDensityChange,
  onClearFilters,
}: Props) {
  const tx = (key: string, params?: Record<string, string | number>) =>
    translate(locale, `supportDirectory.${key}`, params);
  const scopeLabel = (scope: TicketScope) => translate(locale, `supportOperations.scopes.${scope}`);
  const priorityLabel = (priority: string) => translate(locale, `supportTickets.priorityLabels.${priority}`);
  const number = new Intl.NumberFormat(locale);
  const counts: Partial<Record<TicketScope, number>> = summary
    ? { 'all-tickets': summary.totalCount, 'assigned-to-me': summary.assignedToMe, unassigned: summary.unassigned }
    : {};
  const [statusOpen, setStatusOpen] = React.useState(false);
  const statusRef = React.useRef<HTMLDivElement>(null);
  const statusButtonRef = React.useRef<HTMLButtonElement>(null);
  const statusMenuId = React.useId();

  React.useEffect(() => {
    if (!statusOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (!statusRef.current?.contains(event.target as Node)) setStatusOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    statusRef.current?.querySelector<HTMLInputElement>('input')?.focus();
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [statusOpen]);

  const toggleStatus = (status: TicketStatus) =>
    setFilterStatuses(current =>
      current.includes(status) ? current.filter(item => item !== status) : [...current, status],
    );
  const kpiScope = !DIRECTORY_VIEW_SCOPES.includes(activeTab);
  const chips: Array<{ key: string; label: string; onRemove: () => void }> = [
    ...(searchTerm.trim()
      ? [{ key: 'search', label: tx('searchChip', { value: searchTerm.trim() }), onRemove: () => setSearchTerm('') }]
      : []),
    ...(kpiScope
      ? [
          {
            key: 'scope',
            label: tx('queueChip', { value: scopeLabel(activeTab) }),
            onRemove: () => setActiveTab('all-tickets'),
          },
        ]
      : []),
    ...filterStatuses.map(status => ({
      key: `status-${status}`,
      label: statusInfo[status]?.label || status,
      onRemove: () => setFilterStatuses(current => current.filter(item => item !== status)),
    })),
    ...(filterPriority !== 'all'
      ? [
          {
            key: 'priority',
            label: tx('priorityChip', { value: priorityLabel(filterPriority) }),
            onRemove: () => setFilterPriority('all'),
          },
        ]
      : []),
  ];

  return (
    <div className="support-directory-toolbar">
      <div className="support-directory-heading">
        <h2>{tx('title')}</h2>
        <p aria-live="polite">{statusText}</p>
        {/* A labelled, opt-in list instead of a terse "J / K move · …" line nobody could read. */}
        <details className="support-directory-shortcuts">
          <summary>{tx('shortcuts')}</summary>
          <dl>
            <dt>
              <kbd>J</kbd> / <kbd>K</kbd>
            </dt>
            <dd>{tx('shortcutMove')}</dd>
            <dt>
              <kbd>Enter</kbd>
            </dt>
            <dd>{tx('shortcutOpen')}</dd>
            <dt>
              <kbd>P</kbd>
            </dt>
            <dd>{tx('shortcutPreview')}</dd>
            <dt>
              <kbd>/</kbd>
            </dt>
            <dd>{tx('shortcutSearch')}</dd>
          </dl>
        </details>
      </div>

      <div className="support-directory-views" role="group" aria-label={tx('views')}>
        {DIRECTORY_VIEW_SCOPES.map(scope => (
          <button key={scope} type="button" aria-pressed={activeTab === scope} onClick={() => setActiveTab(scope)}>
            {scopeLabel(scope)}
            {counts[scope] != null && <span className="support-directory-count">{number.format(counts[scope]!)}</span>}
          </button>
        ))}
      </div>

      <div className="support-directory-filters">
        <label className="support-directory-search">
          <SearchOutlinedIcon aria-hidden="true" />
          <span className="sr-only">{tx('search')}</span>
          <input
            type="search"
            value={searchTerm}
            onChange={event => setSearchTerm(event.target.value)}
            placeholder={tx('searchPlaceholder')}
          />
          {searchTerm && (
            <button type="button" onClick={() => setSearchTerm('')} aria-label={tx('clearSearch')}>
              <CloseOutlinedIcon aria-hidden="true" />
            </button>
          )}
        </label>

        <div
          ref={statusRef}
          className="support-directory-menu"
          onKeyDown={event => {
            if (event.key === 'Escape' && statusOpen) {
              event.stopPropagation();
              setStatusOpen(false);
              statusButtonRef.current?.focus();
            }
          }}
        >
          <button
            ref={statusButtonRef}
            type="button"
            className="support-directory-control"
            aria-expanded={statusOpen}
            aria-controls={statusOpen ? statusMenuId : undefined}
            data-active={filterStatuses.length > 0 || undefined}
            onClick={() => setStatusOpen(open => !open)}
          >
            {tx('status')}
            {filterStatuses.length > 0 && <span className="support-directory-count">{filterStatuses.length}</span>}
            <ExpandMoreOutlinedIcon aria-hidden="true" />
          </button>
          {statusOpen && (
            <fieldset id={statusMenuId} className="support-directory-popover">
              <legend className="sr-only">{tx('status')}</legend>
              {(SUPPORT_TICKET_STATUSES as readonly TicketStatus[]).map(status => (
                <label key={status}>
                  <input
                    type="checkbox"
                    checked={filterStatuses.includes(status)}
                    onChange={() => toggleStatus(status)}
                  />
                  <span className="support-ticket-status-badge" data-status={status}>
                    {statusInfo[status]?.label || status}
                  </span>
                </label>
              ))}
            </fieldset>
          )}
        </div>

        <label className="support-directory-control" data-active={filterPriority !== 'all' || undefined}>
          <span className="sr-only">{translate(locale, 'supportTickets.filter.priority')}</span>
          <select value={filterPriority} onChange={event => setFilterPriority(event.target.value)}>
            <option value="all">{translate(locale, 'supportTickets.filter.priorityAll')}</option>
            {PRIORITIES.map(priority => (
              <option key={priority} value={priority}>
                {priorityLabel(priority)}
              </option>
            ))}
          </select>
        </label>

        <label className="support-directory-control support-directory-sort">
          <span className="support-directory-control-label">{tx('sort')}</span>
          <select value={queueSort} onChange={event => setQueueSort(event.target.value as TicketSortKey)}>
            {SORTS.map(sort => (
              <option key={sort} value={sort}>
                {translate(locale, `supportOperations.sorts.${sort}`)}
              </option>
            ))}
          </select>
        </label>

        <button
          type="button"
          className="support-directory-control support-directory-density"
          aria-pressed={density === 'compact'}
          aria-label={tx('density')}
          title={density === 'compact' ? tx('densityComfortable') : tx('densityCompact')}
          onClick={() => onDensityChange(density === 'compact' ? 'comfortable' : 'compact')}
        >
          {density === 'compact' ? (
            <DensitySmallOutlinedIcon aria-hidden="true" />
          ) : (
            <DensityMediumOutlinedIcon aria-hidden="true" />
          )}
          <span>{tx('density')}</span>
        </button>
      </div>

      {chips.length > 0 && (
        <div className="support-directory-chips" aria-label={tx('activeFilters')} role="group">
          {chips.map(chip => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={tx('removeFilter', { value: chip.label })}
            >
              <span>{chip.label}</span>
              <CloseOutlinedIcon aria-hidden="true" />
            </button>
          ))}
          <button type="button" className="support-directory-clear" onClick={onClearFilters}>
            {translate(locale, 'supportTickets.filter.clearFilters')}
          </button>
        </div>
      )}
    </div>
  );
}
