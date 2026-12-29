import React from 'react';
import clsx from 'clsx';
import AddRoundedIcon from '@/components/icons/material/AddRounded';
import SearchRoundedIcon from '@/components/icons/material/SearchRounded';
import ForumOutlinedIcon from '@/components/icons/material/ForumOutlined';
import HourglassEmptyRoundedIcon from '@/components/icons/material/HourglassEmptyRounded';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CustomerPortalTicket, Theme } from '../../types';
import {
  type countTickets,
  filterTickets,
  publicMessageCount,
  type PortalTicketFilter,
} from '../../utils/portalTickets';
import { formatRelative, portalText, statusTone } from '../../utils/deskModel';

function TicketRow({
  theme,
  locale,
  ticket,
  active,
  onSelect,
}: {
  theme: Theme;
  locale: string;
  ticket: CustomerPortalTicket;
  active: boolean;
  onSelect: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? 'true' : undefined}
      className={clsx(
        'relative block w-full border-b px-4 py-3.5 text-left transition-colors',
        workspace.border,
        active
          ? theme === 'dark'
            ? 'bg-blue-500/10'
            : 'bg-blue-50/80'
          : theme === 'dark'
            ? 'hover:bg-slate-800/50'
            : 'hover:bg-slate-50',
      )}
    >
      {active ? <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px] bg-blue-600" /> : null}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className={clsx('font-mono font-semibold', workspace.textMuted)}>{ticket.reference ?? ''}</span>
        <span className={workspace.textMuted}>{formatRelative(locale, ticket.lastMessageAt || ticket.createdAt)}</span>
      </div>
      <p className={clsx('mt-1 line-clamp-2 text-sm font-semibold leading-5', workspace.textPrimary)}>
        {ticket.subject}
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <EnterpriseStatusBadge
          theme={theme}
          tone={statusTone(ticket.status)}
          dot
          className="!px-2 !py-0.5 !text-[11px]"
        >
          {t(`status_${ticket.status}`)}
        </EnterpriseStatusBadge>
        {ticket.status === 'waiting-on-customer' ? (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-300">
            <HourglassEmptyRoundedIcon sx={{ fontSize: 12 }} />
            {t('statWaiting')}
          </span>
        ) : null}
        <span className={clsx('ml-auto text-[11px]', workspace.textMuted)}>
          {t('messages', { count: publicMessageCount(ticket) })}
        </span>
      </div>
    </button>
  );
}

export function PortalTicketList({
  theme,
  locale,
  tickets,
  counts,
  selectedId,
  filter,
  search,
  hiddenOnMobile,
  onFilter,
  onSearch,
  onSelect,
  onCreate,
}: {
  theme: Theme;
  locale: string;
  tickets: CustomerPortalTicket[];
  counts: ReturnType<typeof countTickets>;
  selectedId: string | null;
  filter: PortalTicketFilter;
  search: string;
  hiddenOnMobile: boolean;
  onFilter: (filter: PortalTicketFilter) => void;
  onSearch: (search: string) => void;
  onSelect: (ticketKey: string) => void;
  onCreate: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);
  const visibleTickets = React.useMemo(() => filterTickets(tickets, filter, search), [filter, search, tickets]);
  const filters: Array<{ id: PortalTicketFilter; label: string; count: number }> = [
    { id: 'all', label: t('filterAll'), count: tickets.length },
    { id: 'open', label: t('filterOpen'), count: counts.open },
    { id: 'resolved', label: t('filterResolved'), count: counts.resolved },
  ];
  return (
    <section
      aria-label={t('myRequests')}
      className={clsx(
        'flex flex-col overflow-hidden rounded-2xl border lg:max-h-[calc(100vh-14rem)]',
        workspace.surface,
        hiddenOnMobile && 'hidden lg:flex',
      )}
    >
      <div className={clsx('space-y-3 border-b p-4', workspace.border)}>
        <h2 className={clsx('text-sm font-semibold', workspace.textPrimary)}>{t('myRequests')}</h2>
        <div
          role="tablist"
          aria-label={t('myRequests')}
          className={clsx('grid grid-cols-3 rounded-lg p-0.5', theme === 'dark' ? 'bg-slate-950' : 'bg-slate-100')}
        >
          {filters.map(item => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={filter === item.id}
              onClick={() => onFilter(item.id)}
              className={clsx(
                'rounded-md px-2 py-1.5 text-xs font-semibold transition-colors',
                filter === item.id
                  ? theme === 'dark'
                    ? 'bg-slate-800 text-slate-100'
                    : 'bg-white text-slate-900 shadow-sm'
                  : workspace.textSecondary,
              )}
            >
              {item.label} <span className="tabular-nums opacity-70">{item.count}</span>
            </button>
          ))}
        </div>
        <div className="relative">
          <SearchRoundedIcon
            aria-hidden="true"
            className={clsx('pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2', workspace.textMuted)}
            sx={{ fontSize: 18 }}
          />
          <input
            type="search"
            value={search}
            onChange={event => onSearch(event.target.value)}
            placeholder={t('search')}
            aria-label={t('search')}
            className={clsx('h-9 w-full rounded-lg border pl-8 pr-3 text-[13px] outline-none', workspace.input)}
          />
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tickets.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div
              className={clsx('mx-auto flex h-12 w-12 items-center justify-center rounded-xl border', workspace.badge)}
            >
              <ForumOutlinedIcon />
            </div>
            <p className={clsx('mt-4 text-sm font-semibold', workspace.textPrimary)}>{t('emptyTitle')}</p>
            <p className={clsx('mt-1.5 text-[13px] leading-5', workspace.textSecondary)}>{t('emptyHint')}</p>
            <EnterpriseButton theme={theme} variant="primary" size="compact" className="mt-4" onClick={onCreate}>
              <AddRoundedIcon sx={{ fontSize: 17 }} />
              {t('newRequest')}
            </EnterpriseButton>
          </div>
        ) : visibleTickets.length === 0 ? (
          <p className={clsx('px-6 py-10 text-center text-[13px]', workspace.textSecondary)}>{t('noMatch')}</p>
        ) : (
          visibleTickets.map(ticket => (
            <TicketRow
              key={ticket.key}
              theme={theme}
              locale={locale}
              ticket={ticket}
              active={ticket.key === selectedId}
              onSelect={() => onSelect(ticket.key)}
            />
          ))
        )}
      </div>
    </section>
  );
}
