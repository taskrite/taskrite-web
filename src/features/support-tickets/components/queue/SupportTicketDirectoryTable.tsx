import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import HistoryOutlinedIcon from '@/components/icons/material/HistoryOutlined';
import HelpOutlineIcon from '@/components/icons/material/HelpOutline';
import WarningAmberOutlinedIcon from '@/components/icons/material/WarningAmberOutlined';
import VisibilityOutlinedIcon from '@/components/icons/material/VisibilityOutlined';
import { SupportPriority, initialsOf } from '../SupportPriority';
import { SUPPORT_QUEUE_PAGE_SIZE } from '../../constants';
import { isUnverifiableSla } from '../../utils/ticketDisplay';
import { translate } from '@/i18n';
import { parseBusinessTimestamp } from '@/lib/format/businessTime';
import type { SupportTicket, TicketSla, TicketSortKey } from '../../types';

const columns = ['ticket', 'routing', 'status', 'priority', 'assignee', 'sla', 'age', 'updated', 'actions'];
const TERMINAL = new Set(['resolved', 'closed']);

/** How long an unresolved request has been open; terminal requests show a dash. */
export function ticketAge(ticket: Pick<SupportTicket, 'status' | 'createdAt'>, locale: string, now = Date.now()) {
  if (TERMINAL.has(ticket.status)) return null;
  const opened = parseBusinessTimestamp(ticket.createdAt).getTime();
  if (!Number.isFinite(opened)) return null;
  const hours = Math.max(0, Math.floor((now - opened) / 3_600_000));
  const label =
    hours < 1
      ? translate(locale, 'supportDirectory.ageNow')
      : hours < 48
        ? translate(locale, 'supportDirectory.ageHours', { count: hours })
        : translate(locale, 'supportDirectory.ageDays', { count: Math.floor(hours / 24) });
  return { label, tone: hours >= 24 * 7 ? 'danger' : hours >= 72 ? 'warning' : undefined };
}

export default function SupportTicketDirectoryTable({
  density = 'comfortable',
  locale = 'en',
  tickets,
  loading,
  emptyState,
  t,
  statusInfo,
  priorityInfo,
  formatDateTime,
  getSlaLabel,
  getSlaTone,
  detailHref,
  onNavigate,
  onPreview,
  queueSort,
  setQueueSort,
}: {
  density?: 'comfortable' | 'compact';
  locale?: string;
  queueSort?: TicketSortKey;
  setQueueSort?: (sort: TicketSortKey) => void;
  loading: boolean;
  emptyState: React.ReactNode;
  tickets: SupportTicket[];
  t: (key: string) => string;
  statusInfo: Record<string, { label: string }>;
  priorityInfo: Record<string, { label: string }>;
  formatDateTime: (value: string) => string;
  getSlaLabel: (sla?: TicketSla | null) => string;
  getSlaTone: (sla?: TicketSla | null) => string;
  detailHref: (id: number) => string;
  onNavigate: () => void;
  onPreview: (id: number) => void;
}) {
  const navigate = useNavigate();
  const sortable: Record<string, TicketSortKey> = {
    ticket: 'newest-created',
    priority: 'highest-priority',
    sla: 'sla-risk',
    updated: 'recently-updated',
  };
  return (
    <table className="ticket-directory-table" data-density={density} aria-label={t('supportWorkspace.ticket')}>
      <thead>
        <tr>
          {columns.map(key => (
            <th
              key={key}
              scope="col"
              aria-sort={sortable[key] && queueSort === sortable[key] ? 'descending' : undefined}
              className={`ticket-col-${key}`}
            >
              {sortable[key] && setQueueSort ? (
                <button type="button" onClick={() => setQueueSort(sortable[key])}>
                  {t(`supportWorkspace.${key}`)}
                  {queueSort === sortable[key] ? <span aria-hidden="true"> ↓</span> : null}
                </button>
              ) : (
                t(`supportWorkspace.${key}`)
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {loading ? (
          Array.from({ length: SUPPORT_QUEUE_PAGE_SIZE }, (_, row) => (
            <tr key={`pending-${row}`} className="ticket-directory-placeholder" aria-hidden="true">
              {columns.map(column => (
                <td key={column} className={`ticket-col-${column}`} />
              ))}
            </tr>
          ))
        ) : tickets.length === 0 ? (
          <tr className="ticket-directory-empty">
            <td colSpan={columns.length}>{emptyState}</td>
          </tr>
        ) : (
          tickets.map(ticket => {
            const unknown = isUnverifiableSla(ticket.sla);
            const historical = !unknown && ticket.sla?.isHistoricalBreach;
            const tone = getSlaTone(ticket.sla);
            const age = ticketAge(ticket, locale);
            const SlaIcon = unknown
              ? HelpOutlineIcon
              : historical
                ? HistoryOutlinedIcon
                : tone === 'danger' || tone === 'warning'
                  ? WarningAmberOutlinedIcon
                  : null;
            return (
              <tr
                key={ticket.id}
                onClick={event => {
                  if ((event.target as HTMLElement).closest('a,button')) return;
                  onNavigate();
                  navigate(detailHref(ticket.id));
                }}
              >
                <td className="ticket-col-ticket">
                  <Link
                    className="ticket-title-link"
                    data-ticket-id={ticket.id}
                    to={detailHref(ticket.id)}
                    onClick={onNavigate}
                  >
                    <span className="ticket-id">SUP-{ticket.id}</span>
                    <span className="ticket-title" title={ticket.title}>
                      {ticket.title}
                    </span>
                  </Link>
                </td>
                <td className="ticket-col-routing" data-label={t('supportWorkspace.routing')}>
                  <span className="sr-only">{t('supportWorkspace.requesting')}: </span>
                  <span className="ticket-route-name" title={ticket.fromDepartment}>
                    {ticket.fromDepartment || '—'}
                  </span>
                  <span className="ticket-route-arrow" aria-hidden="true">
                    {' '}
                    →{' '}
                  </span>
                  <span className="sr-only">{t('supportWorkspace.receiving')}: </span>
                  <strong className="ticket-route-name" title={ticket.toDepartment}>
                    {ticket.toDepartment || '—'}
                  </strong>
                </td>
                <td className="ticket-col-status" data-label={t('supportWorkspace.status')}>
                  <span className="support-ticket-status-badge" data-status={ticket.status}>
                    {statusInfo[ticket.status]?.label || ticket.status}
                  </span>
                </td>
                <td className="ticket-col-priority" data-label={t('supportWorkspace.priority')}>
                  <SupportPriority
                    priority={ticket.priority}
                    label={priorityInfo[ticket.priority]?.label || ticket.priority}
                  />
                </td>
                <td
                  className="ticket-col-assignee"
                  data-label={t('supportWorkspace.assignee')}
                  data-unassigned={!ticket.assignedTo}
                >
                  {ticket.assignedTo?.name ? (
                    <span className="ticket-assignee" title={ticket.assignedTo.name}>
                      <span className="ticket-assignee-avatar" aria-hidden="true">
                        {initialsOf(ticket.assignedTo.name)}
                      </span>
                      <span className="ticket-assignee-name">{ticket.assignedTo.name}</span>
                    </span>
                  ) : (
                    <span className="ticket-assignee">
                      <span className="ticket-assignee-avatar" data-empty="true" aria-hidden="true" />
                      <span className="ticket-assignee-name">{t('supportWorkspace.unassigned')}</span>
                    </span>
                  )}
                </td>
                <td className="ticket-col-sla" data-label="SLA">
                  <span className="support-ticket-sla-badge" data-tone={tone}>
                    {SlaIcon && <SlaIcon aria-hidden="true" />}
                    {getSlaLabel(ticket.sla)}
                  </span>
                </td>
                <td className="ticket-col-age" data-label={translate(locale, 'supportDirectory.age')}>
                  {age ? (
                    <span
                      className="ticket-age"
                      data-tone={age.tone}
                      title={translate(locale, 'supportDirectory.ageHint')}
                    >
                      {age.label}
                    </span>
                  ) : (
                    <span className="ticket-age-none" aria-hidden="true">
                      —
                    </span>
                  )}
                </td>
                <td className="ticket-col-updated" data-label={t('supportWorkspace.updated')}>
                  <time
                    dateTime={ticket.updatedAt || ticket.createdAt}
                    title={formatDateTime(ticket.updatedAt || ticket.createdAt)}
                  >
                    {formatDateTime(ticket.updatedAt || ticket.createdAt)}
                  </time>
                </td>
                <td className="ticket-col-actions">
                  <button
                    type="button"
                    className="ticket-preview-button"
                    aria-label={`${t('supportWorkspace.preview')} SUP-${ticket.id}`}
                    title={t('supportWorkspace.preview')}
                    onClick={() => onPreview(ticket.id)}
                  >
                    <VisibilityOutlinedIcon aria-hidden="true" />
                  </button>
                </td>
              </tr>
            );
          })
        )}
      </tbody>
    </table>
  );
}
