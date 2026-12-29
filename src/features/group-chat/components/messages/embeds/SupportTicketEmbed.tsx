import { translate } from '@/i18n';
import { getSlaLabel, getSlaTone } from '@/features/support-tickets/utils/ticketDisplay';
import { useSharedTicketDetails } from '../../../hooks/useSharedTicketDetails';
import type { SupportTicket } from '../../../types';
import { priorityLabel, ticketStatusLabel, ticketStatusTone } from '../../../utils/workItemDisplay';
import { EmbedMetaText, EmbedPriority, ResourceEmbedCard } from './ResourceEmbedCard';
import { TicketDepartments } from './TicketDepartments';

const TICKET_ICON =
  'M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z';

type SupportTicketEmbedProps = {
  /** Only the id is trusted: the card shows what the server returns for the current user. */
  ticket: SupportTicket;
  isDark: boolean;
  locale: string;
  onOpen: (ticketId: number) => void;
};

export function SupportTicketEmbed({ ticket: reference, locale, onOpen }: SupportTicketEmbedProps) {
  const { ticket, loading } = useSharedTicketDetails(reference.id);
  if (!ticket)
    return (
      <p className="chat-share-unavailable">
        {translate(locale, loading ? 'chatConversation.ticketLoading' : 'chatConversation.ticketUnavailable')}
      </p>
    );

  const priority = ticket.priority ? String(ticket.priority).toLowerCase() : null;

  return (
    <ResourceEmbedCard
      tone="emerald"
      iconPath={TICKET_ICON}
      title={ticket.title}
      openLabel={translate(locale, 'ui.messageEmbeds.openTicket')}
      onOpen={() => onOpen(ticket.id)}
      badge={
        <span className="tr-status-pill shrink-0 text-[11px]" data-tone={ticketStatusTone(ticket.status)}>
          {ticketStatusLabel(ticket.status, locale)}
        </span>
      }
      meta={
        <>
          <EmbedMetaText>SUP-{ticket.id}</EmbedMetaText>
          {priority && <EmbedPriority priority={priority} label={priorityLabel(locale, priority, 'ticket')} />}
          <TicketDepartments ticket={ticket} />
        </>
      }
      footer={
        ticket.sla ? (
          <span className="chat-ticket-sla" data-tone={getSlaTone(ticket.sla)}>
            {getSlaLabel(ticket.sla, locale)}
          </span>
        ) : (
          <span />
        )
      }
    />
  );
}
