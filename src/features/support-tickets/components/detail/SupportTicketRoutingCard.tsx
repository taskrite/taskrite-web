import { translate } from '@/i18n';
import React from 'react';
import ArrowForwardOutlinedIcon from '@/components/icons/material/ArrowForwardOutlined';
import BusinessOutlinedIcon from '@/components/icons/material/BusinessOutlined';
import type { SupportTicket } from '../../types';

export default function SupportTicketRoutingCard({ ticket, locale }: { ticket: SupportTicket; locale: string }) {
  return (
    <section aria-label={translate(locale, 'supportWorkspace.routing')} className="border-y py-3 border-tr-border">
      <h3 className="mb-3 text-xs font-semibold uppercase text-tr-text-tertiary">
        {translate(locale, 'supportWorkspace.routing')}
      </h3>
      <div className="flex flex-col gap-3 rounded-md p-3 sm:flex-row sm:items-center bg-blue-50/70 dark:bg-blue-400/5">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <BusinessOutlinedIcon className="shrink-0 text-blue-500" />
          <div className="min-w-0">
            <p className="text-[11px] text-tr-text-tertiary">{translate(locale, 'supportWorkspace.requesting')}</p>
            <p className="truncate text-sm font-semibold text-tr-text-primary">{ticket.fromDepartment || '-'}</p>
          </div>
        </div>
        <ArrowForwardOutlinedIcon className="rotate-90 self-center text-blue-500 sm:rotate-0" />
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <BusinessOutlinedIcon className="shrink-0 text-blue-500" />
          <div className="min-w-0">
            <p className="text-[11px] text-tr-text-tertiary">{translate(locale, 'supportWorkspace.receiving')}</p>
            <p className="truncate text-sm font-semibold text-tr-text-primary">{ticket.toDepartment || '-'}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
