import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { parseEntityId } from '@/hooks/useDirectoryNavigation';
import {
  SUPPORT_TICKET_STATUSES,
  type SupportTicketStatus,
  type TicketDetailTab,
  type TicketScope,
  type TicketSortKey,
} from '../types';

const DIRECTORY_PATH = '/crm/support-tickets';
const SCOPES: TicketScope[] = [
  'open-tickets',
  'resolved-today',
  'all-tickets',
  'assigned-to-me',
  'department-tickets',
  'my-tickets',
  'awaiting-my-response',
  'unassigned',
  'sla-at-risk',
];
const SORTS: TicketSortKey[] = ['recently-updated', 'oldest-waiting', 'highest-priority', 'sla-risk', 'newest-created'];
const PRIORITIES = ['low', 'medium', 'high', 'critical'];
const DETAIL_TABS: TicketDetailTab[] = ['details', 'responses', 'attachments', 'history'];

/** URL input is untrusted: anything outside the known values falls back to the default. */
function knownOr<T extends string>(known: readonly T[], value: string | null, fallback: T): T {
  return known.includes(value as T) ? (value as T) : fallback;
}

/** Queue filters, sorting, paging and the detail tab live in the URL, so they survive reloads and Back. */
export function useSupportTicketNavigation(workspace: number | null) {
  const [params, setParams] = useSearchParams();
  const statusesKey = params
    .getAll('status')
    .filter(value => SUPPORT_TICKET_STATUSES.includes(value as SupportTicketStatus))
    .join(',');
  const filterStatuses = React.useMemo(
    () => (statusesKey ? (statusesKey.split(',') as SupportTicketStatus[]) : []),
    [statusesKey],
  );
  const activeTab = knownOr(SCOPES, params.get('queue'), 'all-tickets');
  const queueSort = knownOr(SORTS, params.get('sort'), 'recently-updated');
  const searchTerm = params.get('q') || '';
  const filterPriority = knownOr(PRIORITIES, params.get('priority'), 'all');
  const queuePage = parseEntityId(params.get('page') || undefined) || 1;
  // Conversation is where support work happens, so it is the default; the other sections are explicit.
  const detailTab = knownOr(DETAIL_TABS, params.get('tab'), 'responses');
  const update = React.useCallback(
    (key: string, value: string | string[], resetPage = true) =>
      setParams(
        previous => {
          const next = new URLSearchParams(previous);
          next.delete(key);
          (Array.isArray(value) ? value : [value]).filter(Boolean).forEach(item => next.append(key, item));
          if (resetPage) next.delete('page');
          return next;
        },
        { replace: true },
      ),
    [setParams],
  );
  const dispatch =
    <T>(
      key: string,
      current: T,
      serialize: (value: T) => string | string[],
      reset = true,
    ): React.Dispatch<React.SetStateAction<T>> =>
    value =>
      update(key, serialize(typeof value === 'function' ? (value as (previous: T) => T)(current) : value), reset);
  const listParams = new URLSearchParams();
  if (workspace) listParams.set('workspace', String(workspace));
  if (searchTerm) listParams.set('q', searchTerm);
  if (activeTab !== 'all-tickets') listParams.set('queue', activeTab);
  filterStatuses.forEach(status => listParams.append('status', status));
  if (filterPriority !== 'all') listParams.set('priority', filterPriority);
  if (queueSort !== 'recently-updated') listParams.set('sort', queueSort);
  if (queuePage > 1) listParams.set('page', String(queuePage));
  const listQuery = listParams.toString() ? `?${listParams}` : '';
  return {
    /** The non-default filters as a query string; identifies the list the user is working through. */
    listQuery,
    directoryHref: `${DIRECTORY_PATH}${listQuery}`,
    detailHref: (id: number) => `${DIRECTORY_PATH}/${id}${listQuery}`,
    activeTab,
    queueSort,
    searchTerm,
    filterPriority,
    filterStatuses,
    queuePage,
    detailTab,
    setActiveTab: dispatch<TicketScope>('queue', activeTab, value => (value === 'all-tickets' ? '' : value)),
    setQueueSort: dispatch<TicketSortKey>('sort', queueSort, value => (value === 'recently-updated' ? '' : value)),
    setSearchTerm: dispatch<string>('q', searchTerm, value => value),
    setFilterPriority: dispatch<string>('priority', filterPriority, value => (value === 'all' ? '' : value)),
    setFilterStatuses: dispatch<SupportTicketStatus[]>('status', filterStatuses, value => value),
    setQueuePage: dispatch<number>('page', queuePage, value => (value <= 1 ? '' : String(value)), false),
    setDetailTab: dispatch<TicketDetailTab>('tab', detailTab, value => (value === 'responses' ? '' : value), false),
    clearFilters: () =>
      setParams(
        previous => {
          const next = new URLSearchParams(previous);
          ['q', 'status', 'priority', 'page', 'queue', 'sort'].forEach(key => next.delete(key));
          return next;
        },
        { replace: true },
      ),
  };
}
