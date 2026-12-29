import { translateFor } from '@/i18n';
import React from 'react';
import ArrowForwardOutlinedIcon from '@/components/icons/material/ArrowForwardOutlined';
import { SupportPriority } from '../SupportPriority';
import type { SlaTone, SupportTicket, TicketSla } from '../../types';

const toneClasses: Record<SlaTone, string> = {
  neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  info: 'bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300',
  danger: 'bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300',
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300',
};

export default function SupportTicketListItem({
  ticket,
  selected,
  locale,
  statusLabel,
  priorityLabel,
  formatDateTime,
  getSlaLabel,
  getSlaTone,
  onSelect,
}: {
  ticket: SupportTicket;
  selected: boolean;
  isDark: boolean;
  locale: string;
  statusLabel: string;
  priorityLabel?: string;
  formatDateTime: (value: string) => string;
  getSlaLabel: (sla?: TicketSla | null) => string;
  getSlaTone: (sla?: TicketSla | null) => SlaTone;
  onSelect: () => void;
}) {
  const isTr = locale.toLowerCase().startsWith('tr');
  const priorityLabels: Record<SupportTicket['priority'], string> = {
    low: translateFor(isTr, 'ui.supportTicketListItem.low'),
    medium: translateFor(isTr, 'ui.supportTicketListItem.medium'),
    high: translateFor(isTr, 'ui.supportTicketListItem.high'),
    critical: translateFor(isTr, 'ui.supportTicketListItem.critical'),
  };
  const route = [ticket.fromDepartment, ticket.toDepartment].filter(Boolean);
  const slaTone = ticket.sla ? getSlaTone(ticket.sla) : null;

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={selected ? 'true' : undefined}
      className={`support-ticket-list-item group relative block w-full rounded-md border px-3 py-2.5 text-left transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-blue-500 ${
        selected
          ? 'border-blue-200 bg-blue-50 dark:border-blue-700/70 dark:bg-blue-400/10'
          : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/65'
      }`}
    >
      {selected ? (
        <span className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-blue-600 dark:bg-blue-400" />
      ) : null}
      <div className="flex min-w-0 items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold tabular-nums text-blue-700 dark:text-blue-300">SUP-{ticket.id}</span>
        <time className={'text-tr-text-tertiary'} dateTime={ticket.updatedAt || ticket.createdAt}>
          {formatDateTime(ticket.updatedAt || ticket.createdAt)}
        </time>
      </div>
      <p
        className="mt-1 line-clamp-2 break-words text-[13px] font-semibold leading-5 text-tr-text-primary"
        title={ticket.title}
      >
        {ticket.title}
      </p>
      {route.length ? (
        <div
          className="mt-1.5 flex min-w-0 items-center gap-1 text-[11px] text-tr-text-secondary"
          title={route.join(' -> ')}
        >
          <span className="max-w-[42%] truncate">{route[0]}</span>
          {route.length > 1 ? (
            <>
              <ArrowForwardOutlinedIcon className="shrink-0 text-[13px] text-blue-500" />
              <span className="min-w-0 truncate font-medium">{route[1]}</span>
            </>
          ) : null}
        </div>
      ) : null}
      <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
        <span className="support-ticket-status-label" data-status={ticket.status}>
          {statusLabel}
        </span>
        <SupportPriority
          priority={ticket.priority}
          label={priorityLabel || priorityLabels[ticket.priority] || ticket.priority}
        />
        {slaTone ? (
          <span
            data-tone={slaTone}
            className={`support-ticket-sla-badge rounded px-1.5 py-0.5 font-medium ${toneClasses[slaTone]}`}
          >
            {getSlaLabel(ticket.sla)}
          </span>
        ) : null}
        {ticket.assignedTo?.name ? (
          <span className="min-w-0 max-w-full truncate text-tr-text-tertiary" title={ticket.assignedTo.name}>
            {ticket.assignedTo.name}
          </span>
        ) : null}
      </div>
    </button>
  );
}
