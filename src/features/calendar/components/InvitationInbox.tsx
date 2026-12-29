import React from 'react';
import { format, parseISO } from 'date-fns';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CalendarInvitation, InvitationStatus, ThemeMode } from '../types';
import { codeLabel, invitationStatusLabel, type CalendarCopy, type CalendarCopyKey } from '../utils/copy';
import { formatCalendarDate, formatCalendarTime } from '../utils/dateLabels';
import { EmptyPlannerState } from './PlannerStates';

type StatusFilter = InvitationStatus | 'All';
type InvitationResponse = Exclude<InvitationStatus, 'Pending'>;

const STATUS_FILTERS: StatusFilter[] = ['Pending', 'Accepted', 'Tentative', 'Declined', 'All'];

const RESPONSES: Array<{ status: InvitationResponse; label: CalendarCopyKey }> = [
  { status: 'Accepted', label: 'accept' },
  { status: 'Tentative', label: 'maybe' },
  { status: 'Declined', label: 'decline' },
];

const STATUS_TONES: Partial<Record<InvitationStatus, string>> = {
  Accepted: 'success',
  Tentative: 'warning',
  Declined: 'neutral',
};

function InvitationRow({
  theme,
  copy,
  invitation,
  busy,
  onRespond,
  onOpenDetails,
}: {
  theme: ThemeMode;
  copy: CalendarCopy;
  invitation: CalendarInvitation;
  busy: boolean;
  onRespond: (status: InvitationStatus) => void;
  onOpenDetails: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const start = parseISO(invitation.startDateTime);
  const timeText = invitation.allDay
    ? copy.formAllDay
    : `${formatCalendarTime(invitation.startDateTime, copy)} – ${formatCalendarTime(invitation.endDateTime, copy)}`;

  return (
    <article className={`calendar-invite-row ${workspace.border}`}>
      <div className="calendar-invite-date" aria-hidden="true">
        <span>{formatCalendarDate(start, copy, { month: 'short' })}</span>
        <strong>{format(start, 'd')}</strong>
        <span>{formatCalendarDate(start, copy, { weekday: 'short' })}</span>
      </div>
      <button type="button" onClick={onOpenDetails} className="calendar-invite-main">
        <span className={`calendar-invite-title ${workspace.textPrimary}`}>{invitation.title}</span>
        <span className={`calendar-invite-meta ${workspace.textSecondary}`}>
          <span>{timeText}</span>
          <span>{codeLabel(copy, 'eventType', invitation.eventType)}</span>
          <span>
            {copy.invitedBy}: {invitation.senderName || '—'}
          </span>
          {invitation.location ? <span>{invitation.location}</span> : null}
        </span>
      </button>
      <div className="calendar-invite-actions">
        <span
          className="tr-status-pill"
          data-tone={STATUS_TONES[invitation.invitationStatus] ?? 'info'}
          title={copy.yourResponse}
        >
          {invitationStatusLabel(copy, invitation.invitationStatus)}
        </span>
        <div className="calendar-invite-segment" role="group" aria-label={`${copy.yourResponse} · ${invitation.title}`}>
          {RESPONSES.map(({ status, label }) => (
            <button
              key={status}
              type="button"
              disabled={busy}
              aria-pressed={invitation.invitationStatus === status}
              onClick={() => onRespond(status)}
            >
              {copy[label]}
            </button>
          ))}
        </div>
      </div>
    </article>
  );
}

/** Invitations of the current person, filtered by their answer; unanswered ones come first. */
export default function InvitationInbox({
  theme,
  copy,
  items,
  busyEventId,
  onRespond,
  onOpenDetails,
}: {
  theme: ThemeMode;
  copy: CalendarCopy;
  items: CalendarInvitation[];
  busyEventId: number | null;
  onRespond: (invitation: CalendarInvitation, status: InvitationStatus) => void;
  onOpenDetails: (invitation: CalendarInvitation) => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const [statusFilter, setStatusFilter] = React.useState<StatusFilter>('Pending');
  const itemsWithStatus = (status: StatusFilter) =>
    status === 'All' ? items : items.filter(item => item.invitationStatus === status);
  const visibleItems = itemsWithStatus(statusFilter);

  return (
    <section className={`calendar-invitation-inbox overflow-hidden ${workspace.surface}`}>
      <div
        className={`flex flex-col gap-3 border-b px-4 py-3 md:flex-row md:items-center md:justify-between ${workspace.border}`}
      >
        <div>
          <h2 className={`text-base font-semibold ${workspace.textPrimary}`}>{copy.invitations}</h2>
          <p className={`mt-1 text-xs ${workspace.textSecondary}`}>{copy.invitationPendingSubtitle}</p>
        </div>
        <div
          className={`calendar-invitation-statuses flex max-w-full overflow-x-auto rounded-md border p-1 ${workspace.tab}`}
        >
          {STATUS_FILTERS.map(status => (
            <button
              key={status}
              type="button"
              aria-pressed={statusFilter === status}
              onClick={() => setStatusFilter(status)}
              className="calendar-invite-filter"
            >
              {status === 'All' ? copy.all : invitationStatusLabel(copy, status)}
              <span>{itemsWithStatus(status).length}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="divide-y">
        {visibleItems.length === 0 ? (
          <div className="p-4">
            <EmptyPlannerState
              theme={theme}
              title={copy.invitationEmptyTitle}
              description={copy.invitationEmptyDescription}
            />
          </div>
        ) : (
          visibleItems.map(invitation => (
            <InvitationRow
              key={invitation.eventId}
              theme={theme}
              copy={copy}
              invitation={invitation}
              busy={busyEventId === invitation.eventId}
              onRespond={status => onRespond(invitation, status)}
              onOpenDetails={() => onOpenDetails(invitation)}
            />
          ))
        )}
      </div>
    </section>
  );
}
