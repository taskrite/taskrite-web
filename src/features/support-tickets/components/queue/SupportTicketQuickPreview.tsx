import React from 'react';
import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { Link } from 'react-router-dom';
import type { SupportTicket } from '../../types';
import EnterpriseState from '@/components/feedback/EnterpriseState';
import SupportTicketRoutingCard from '../detail/SupportTicketRoutingCard';
import { getSlaTone } from '../../utils/ticketDisplay';
import CloseOutlinedIcon from '@/components/icons/material/CloseOutlined';

export default function SupportTicketQuickPreview({
  id,
  revision,
  theme,
  locale,
  t,
  onClose,
  loadTicket,
  fullHref,
  onNavigate,
  statusLabel,
  priorityLabel,
  slaLabel,
}: {
  id: number | null;
  revision: number;
  theme: 'light' | 'dark';
  locale: string;
  t: (key: string) => string;
  onClose: () => void;
  loadTicket: (id: number) => Promise<SupportTicket>;
  fullHref: (id: number) => string;
  onNavigate: () => void;
  statusLabel: (ticket: SupportTicket) => string;
  priorityLabel: (ticket: SupportTicket) => string;
  slaLabel: (ticket: SupportTicket) => string;
}) {
  const [resource, setResource] = React.useState<{ ticket: SupportTicket | null; status: string }>({
    ticket: null,
    status: 'loading',
  });
  React.useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setResource({ ticket: null, status: 'loading' });
    loadTicket(id)
      .then(ticket => {
        if (!cancelled) setResource({ ticket, status: 'ready' });
      })
      .catch(error => {
        if (!cancelled)
          setResource({
            ticket: null,
            status:
              error.status === 403 || error.status === 401
                ? 'forbidden'
                : error.status === 404 || error.status === 410
                  ? 'not-found'
                  : 'error',
          });
      });
    return () => {
      cancelled = true;
    };
  }, [id, revision, loadTicket]);
  const ticket = resource.ticket?.id === id ? resource.ticket : null;
  const displayStatus = !ticket && resource.status === 'ready' ? 'loading' : resource.status;
  return (
    <Dialog open={id !== null} onClose={onClose} className={`ticket-preview-overlay ${theme === 'dark' ? 'dark' : ''}`}>
      <div className="ticket-preview-backdrop" aria-hidden="true" />
      <DialogPanel className="ticket-preview-panel">
        <header>
          <div>
            <span className="ticket-id">{id ? `SUP-${id}` : ''}</span>
            <DialogTitle>{t('supportWorkspace.preview')}</DialogTitle>
          </div>
          <button data-autofocus type="button" onClick={onClose} aria-label={t('common.close')}>
            <CloseOutlinedIcon aria-hidden="true" />
          </button>
        </header>
        <div className="ticket-preview-body">
          {ticket && resource.status === 'ready' ? (
            <>
              <h2>{ticket.title}</h2>
              <div className="ticket-preview-meta">
                <span className="support-ticket-status-badge" data-status={ticket.status}>
                  {statusLabel(ticket)}
                </span>
                <span className="support-priority" data-priority={ticket.priority}>
                  {priorityLabel(ticket)}
                </span>
                <span className="support-ticket-sla-badge" data-tone={getSlaTone(ticket.sla)}>
                  {slaLabel(ticket)}
                </span>
              </div>
              <SupportTicketRoutingCard ticket={ticket} locale={locale} />
              <dl>
                <dt>{t('supportWorkspace.assignee')}</dt>
                <dd>{ticket.assignedTo?.name || t('supportWorkspace.unassigned')}</dd>
              </dl>
              <h3>{t('supportWorkspace.description')}</h3>
              <p className="ticket-preview-description">{ticket.description || t('supportTickets.noDescription')}</p>
            </>
          ) : (
            <EnterpriseState
              variant={displayStatus === 'loading' ? 'loading' : 'error'}
              title={t(`enterpriseUi.detail.${displayStatus}`)}
              compact
            />
          )}
        </div>
        <footer>
          {ticket && (
            <Link to={fullHref(ticket.id)} onClick={onNavigate}>
              {t('supportWorkspace.openFull')}
            </Link>
          )}
        </footer>
      </DialogPanel>
    </Dialog>
  );
}
