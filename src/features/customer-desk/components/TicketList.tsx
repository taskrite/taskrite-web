import React from 'react';
import clsx from 'clsx';
import SearchRoundedIcon from '@/components/icons/material/SearchRounded';
import CloseRoundedIcon from '@/components/icons/material/CloseRounded';
import InboxOutlinedIcon from '@/components/icons/material/InboxOutlined';
import ReplyRoundedIcon from '@/components/icons/material/ReplyRounded';
import { PriorityBars as UiPriorityBars } from '@/components/ui/PriorityBars';
import './customerDesk.css';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import {
  CUSTOMER_TICKET_PRIORITIES,
  type CustomerDeskSort,
  type CustomerDeskTicketListItem,
  type CustomerTicketPriority,
  type Theme,
} from '../types';
import { deskTicketLabel } from '../utils/ticketLinks';
import { deskText, formatRelative, type TeamMemberOption } from '../utils/deskModel';
import { CompactSelect, EmptyPanel, InitialsAvatar, SkeletonRows } from './DeskPrimitives';

export interface TicketListProps {
  theme: Theme;
  locale: string;
  title: string;
  items: CustomerDeskTicketListItem[];
  total: number;
  loading: boolean;
  loadingMore: boolean;
  error: boolean;
  selectedId: number | null;
  search: string;
  priority: CustomerTicketPriority | '';
  sort: CustomerDeskSort;
  customerFilter: { id: number; name: string } | null;
  member: (userId?: number | null) => TeamMemberOption | undefined;
  onSearch: (value: string) => void;
  onPriority: (value: CustomerTicketPriority | '') => void;
  onSort: (value: CustomerDeskSort) => void;
  onClearCustomer: () => void;
  onSelect: (ticket: CustomerDeskTicketListItem) => void;
  onLoadMore: () => void;
  onRetry: () => void;
}

export function TicketList(props: TicketListProps) {
  const { theme, locale, items, selectedId } = props;
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => deskText(locale, key, params);
  const listRef = React.useRef<HTMLDivElement | null>(null);

  const moveSelection = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'j', 'k'].includes(event.key) || !items.length) return;
    if ((event.target as HTMLElement).tagName === 'INPUT') return;
    event.preventDefault();
    const index = items.findIndex(item => item.id === selectedId);
    const forward = event.key === 'ArrowDown' || event.key === 'j';
    const next = items[Math.min(items.length - 1, Math.max(0, index + (forward ? 1 : -1)))] ?? items[0];
    props.onSelect(next);
    listRef.current?.querySelector<HTMLElement>(`[data-ticket-id="${next.id}"]`)?.focus();
  };

  return (
    <section
      aria-label={props.title}
      className={clsx('flex min-h-0 flex-col border-r', workspace.border, workspace.pageAltBg)}
    >
      <div className={clsx('space-y-2.5 border-b px-4 py-3', workspace.border)}>
        <div className="flex items-center justify-between gap-2">
          <h2 className={clsx('truncate text-[15px] font-semibold', workspace.textPrimary)}>{props.title}</h2>
          <span className={clsx('shrink-0 text-xs font-medium tabular-nums', workspace.textMuted)}>
            {t('resultCount', { count: props.total })}
          </span>
        </div>
        <div className="relative">
          <SearchRoundedIcon
            aria-hidden="true"
            className={clsx('pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2', workspace.textMuted)}
            sx={{ fontSize: 18 }}
          />
          <input
            type="search"
            value={props.search}
            onChange={event => props.onSearch(event.target.value)}
            placeholder={t('searchTickets')}
            aria-label={t('searchTickets')}
            maxLength={120}
            className={clsx('h-9 w-full rounded-lg border pl-8 pr-3 text-[13px] outline-none', workspace.input)}
          />
        </div>
        <div className="flex gap-2">
          <CompactSelect
            theme={theme}
            label={t('priority')}
            value={props.priority}
            onChange={value => props.onPriority(value as CustomerTicketPriority | '')}
            className="flex-1"
          >
            <option value="">{t('allPriorities')}</option>
            {CUSTOMER_TICKET_PRIORITIES.map(priority => (
              <option key={priority} value={priority}>
                {t(`priority_${priority}`)}
              </option>
            ))}
          </CompactSelect>
          <CompactSelect
            theme={theme}
            label={t('sort_recent')}
            value={props.sort}
            onChange={value => props.onSort(value as CustomerDeskSort)}
            className="flex-1"
          >
            <option value="recent">{t('sort_recent')}</option>
            <option value="oldest">{t('sort_oldest')}</option>
            <option value="priority">{t('sort_priority')}</option>
          </CompactSelect>
        </div>
        {props.customerFilter ? (
          <div
            className={clsx(
              'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold',
              workspace.badgeAccent,
            )}
          >
            <span className="truncate">{t('customerFilter', { name: props.customerFilter.name })}</span>
            <button
              type="button"
              onClick={props.onClearCustomer}
              aria-label={t('clearFilter')}
              title={t('clearFilter')}
              className="inline-flex h-5 w-5 items-center justify-center rounded hover:bg-blue-500/10"
            >
              <CloseRoundedIcon sx={{ fontSize: 14 }} />
            </button>
          </div>
        ) : null}
      </div>

      <div
        ref={listRef}
        className="min-h-0 flex-1 overflow-y-auto"
        role="listbox"
        aria-label={props.title}
        tabIndex={-1}
        onKeyDown={moveSelection}
      >
        {props.loading ? (
          <SkeletonRows theme={theme} />
        ) : props.error ? (
          <EmptyPanel
            theme={theme}
            title={t('loadFailed')}
            action={
              <EnterpriseButton theme={theme} size="compact" onClick={props.onRetry}>
                {t('retry')}
              </EnterpriseButton>
            }
          />
        ) : items.length === 0 ? (
          <EmptyPanel
            theme={theme}
            icon={<InboxOutlinedIcon sx={{ fontSize: 22 }} />}
            title={t('emptyQueueTitle')}
            description={props.search.trim() ? t('emptySearchHint') : t('emptyQueueHint')}
          />
        ) : (
          <>
            {items.map(ticket => {
              const selected = ticket.id === selectedId;
              const unread = ticket.unreadForOperationsCount > 0;
              const assignee = props.member(ticket.assignedUserId);
              const customerSpoke = ticket.lastSenderType === 'customer';
              return (
                <button
                  key={ticket.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  data-ticket-id={ticket.id}
                  onClick={() => props.onSelect(ticket)}
                  className={clsx(
                    'group relative block w-full border-b px-4 py-3 text-left outline-none transition-colors focus-visible:bg-blue-500/5',
                    workspace.border,
                    selected
                      ? theme === 'dark'
                        ? 'bg-blue-500/10'
                        : 'bg-blue-50/80'
                      : theme === 'dark'
                        ? 'hover:bg-slate-800/50'
                        : 'hover:bg-slate-50',
                  )}
                >
                  {selected ? (
                    <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-blue-600" />
                  ) : null}
                  <div className="flex items-center gap-2">
                    {unread ? (
                      <span aria-label={t('newBadge')} className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                    ) : null}
                    <span
                      className={clsx(
                        'min-w-0 flex-1 truncate text-xs',
                        unread ? clsx('font-semibold', workspace.textPrimary) : workspace.textSecondary,
                      )}
                    >
                      {ticket.companyName}
                    </span>
                    <span
                      className={clsx(
                        'shrink-0 text-[11px] tabular-nums',
                        unread ? 'font-semibold text-blue-600 dark:text-blue-300' : workspace.textMuted,
                      )}
                    >
                      {formatRelative(locale, ticket.lastMessageAt || ticket.createdAt)}
                    </span>
                  </div>
                  <p
                    className={clsx(
                      'mt-1 truncate text-[14px]',
                      unread ? 'font-semibold' : 'font-medium',
                      workspace.textPrimary,
                    )}
                  >
                    <span className={clsx('mr-1.5 font-mono text-[12px] font-normal', workspace.textMuted)}>
                      {deskTicketLabel(ticket)}
                    </span>
                    {ticket.subject}
                  </p>
                  <p className={clsx('mt-1 line-clamp-1 text-xs', workspace.textSecondary)}>
                    {customerSpoke ? (
                      <ReplyRoundedIcon
                        aria-label={t('customerReplied')}
                        className="mr-1 -mt-0.5 text-blue-500"
                        sx={{ fontSize: 14 }}
                      />
                    ) : null}
                    {ticket.preview}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="cd-status cd-status--compact" data-status={ticket.status}>
                      {t(`status_${ticket.status}`)}
                    </span>
                    <span
                      className="cd-priority !px-0 !text-[12px]"
                      data-priority={ticket.priority}
                      title={`${t('priority')}: ${t(`priority_${ticket.priority}`)}`}
                    >
                      <UiPriorityBars priority={ticket.priority} size={13} />
                      {t(`priority_${ticket.priority}`)}
                    </span>
                    <span className="flex-1" />
                    {assignee ? (
                      <span title={`${t('assignee')}: ${assignee.name}`}>
                        <InitialsAvatar name={assignee.name} size="xs" />
                      </span>
                    ) : (
                      <span className={clsx('text-[11px]', workspace.textMuted)}>{t('unassigned')}</span>
                    )}
                  </div>
                </button>
              );
            })}
            {items.length < props.total ? (
              <div className="p-3">
                <EnterpriseButton
                  theme={theme}
                  size="compact"
                  className="w-full"
                  busy={props.loadingMore}
                  onClick={props.onLoadMore}
                >
                  {t('loadMore')}
                </EnterpriseButton>
              </div>
            ) : null}
          </>
        )}
      </div>
    </section>
  );
}
