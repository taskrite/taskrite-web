import React from 'react';
import { translate } from '@/i18n';
import {
  SUPPORT_TICKET_DONE_STATUSES,
  SUPPORT_TICKET_STATUSES,
  type PriorityInfoMap,
  type StatusInfoMap,
  type SupportTicket,
  type SupportTicketStatus,
} from '../../types';
import { SupportMenuButton } from '../SupportMenuButton';
import { SupportPriority } from '../SupportPriority';

const PRIORITIES: SupportTicket['priority'][] = ['low', 'medium', 'high', 'critical'];

type Props = {
  ticket: SupportTicket;
  locale: string;
  statusInfo: StatusInfoMap;
  priorityInfo: PriorityInfoMap;
  slaChip: React.ReactNode;
  formatDateTime: (dateString: string) => string;
  onStatusChange: (status: SupportTicketStatus) => void;
  /** Without it the priority is shown but cannot be changed. */
  onPriorityChange?: (priority: SupportTicket['priority']) => void;
};

/** The line under the title: status and priority menus, SLA, route, assignee and dates. */
export default function SupportTicketDetailMeta({
  ticket,
  locale,
  statusInfo,
  priorityInfo,
  slaChip,
  formatDateTime,
  onStatusChange,
  onPriorityChange,
}: Props) {
  const tx = (key: string, params?: Record<string, string | number>) =>
    translate(locale, `supportDetail.${key}`, params);
  const done = SUPPORT_TICKET_DONE_STATUSES.includes(ticket.status);
  const statusLabel = statusInfo[ticket.status]?.label || ticket.status;
  const priorityLabel = priorityInfo[ticket.priority]?.label || ticket.priority;
  // "completed" is set by workflows, so it is offered only when the ticket already has it.
  const statusOptions = SUPPORT_TICKET_STATUSES.filter(
    status => status !== 'completed' || ticket.status === 'completed',
  );
  const latestResponseAt = ticket.responses[ticket.responses.length - 1]?.createdAt;

  return (
    <div className="support-detail-meta">
      <SupportMenuButton
        disabled={done}
        ariaLabel={tx('changeStatus', { value: statusLabel })}
        className="support-detail-chip"
        label={
          <span className="support-ticket-status-badge" data-status={ticket.status}>
            {statusLabel}
          </span>
        }
        items={statusOptions.map(status => ({
          key: status,
          label: (
            <span className="support-ticket-status-badge" data-status={status}>
              {statusInfo[status]?.label || status}
            </span>
          ),
          checked: status === ticket.status,
          onSelect: () => onStatusChange(status),
        }))}
      />
      {onPriorityChange ? (
        <SupportMenuButton
          disabled={done}
          ariaLabel={tx('changePriority', { value: priorityLabel })}
          className="support-detail-chip"
          label={<SupportPriority priority={ticket.priority} label={priorityLabel} />}
          items={PRIORITIES.map(priority => ({
            key: priority,
            label: <SupportPriority priority={priority} label={priorityInfo[priority]?.label || priority} />,
            checked: priority === ticket.priority,
            onSelect: () => onPriorityChange(priority),
          }))}
        />
      ) : (
        <SupportPriority priority={ticket.priority} label={priorityLabel} />
      )}
      {slaChip}
      <span className="support-detail-meta-sep" aria-hidden="true" />
      <span className="support-detail-route">
        {ticket.fromDepartment} → {ticket.toDepartment}
      </span>
      <span className="support-detail-meta-item" data-unassigned={!ticket.assignedTo?.name || undefined}>
        {ticket.assignedTo?.name || translate(locale, 'ui.supportTicketDetailPanel.unassigned')}
      </span>
      <span className="support-detail-meta-item">
        {translate(locale, 'ui.supportTicketDetailPanel.updated')}:{' '}
        <time dateTime={ticket.updatedAt}>{formatDateTime(ticket.updatedAt)}</time>
      </span>
      {latestResponseAt ? (
        <span className="support-detail-meta-item">
          {translate(locale, 'ui.supportTicketDetailPanel.lastReply')}: {formatDateTime(latestResponseAt)}
        </span>
      ) : null}
    </div>
  );
}
