import { translate, translateFor } from '@/i18n';
import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { safeMarkdownUrlTransform } from '@/lib/security/markdownSecurity';
import type { SupportTicket } from '../../types';
import SupportTicketRoutingCard from './SupportTicketRoutingCard';

type SupportTicketDetailsTabProps = {
  canAccessTaskBoard?: boolean;
  formatDateTime: (dateString: string) => string;
  isDark: boolean;
  locale: string;
  selectedTicket: SupportTicket;
  t: (key: string) => string;
};

export default function SupportTicketDetailsTab({
  canAccessTaskBoard = false,
  formatDateTime,
  locale,
  selectedTicket,
  t,
}: SupportTicketDetailsTabProps) {
  const isTr = locale.toLowerCase().startsWith('tr');
  const ticketMetadata = selectedTicket as SupportTicket & {
    category?: string | null;
    tags?: string[] | string | null;
    requestType?: string | null;
    source?: string | null;
  };
  const tags = Array.isArray(ticketMetadata.tags)
    ? ticketMetadata.tags
    : typeof ticketMetadata.tags === 'string' && ticketMetadata.tags.trim()
      ? ticketMetadata.tags
          .split(',')
          .map(tag => tag.trim())
          .filter(Boolean)
      : [];
  const metadataRows = [
    {
      label: translate(locale, 'supportUx.requestedBy'),
      value: `${selectedTicket.createdBy.name}${selectedTicket.createdBy.department ? ` - ${selectedTicket.createdBy.department}` : ''}`,
    },
    { label: translate(locale, 'supportUx.created'), value: formatDateTime(selectedTicket.createdAt) },
    {
      label: translate(locale, 'supportUx.updated'),
      value: formatDateTime(selectedTicket.updatedAt || selectedTicket.createdAt),
    },
    { label: translate(locale, 'supportUx.category'), value: ticketMetadata.category || null },
    { label: translate(locale, 'supportUx.requestType'), value: ticketMetadata.requestType || null },
    { label: translate(locale, 'supportUx.source'), value: ticketMetadata.source || null },
  ].filter(row => row.value);

  return (
    <div className="w-full space-y-4 p-4 sm:p-5">
      {canAccessTaskBoard && (
        <p className="text-xs text-slate-500">
          {translateFor(isTr, 'ui.supportTicketDetailsTab.ifRequestNeedsDelivery')}
        </p>
      )}
      <section aria-labelledby={`support-ticket-details-description-${selectedTicket.id}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b pb-2 border-tr-border">
          <h3
            id={`support-ticket-details-description-${selectedTicket.id}`}
            className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500"
          >
            {t('supportTickets.modal.description')}
          </h3>
        </div>
        <div className="prose prose-sm max-w-none break-words [overflow-wrap:anywhere] prose-slate [&_p]:text-slate-700 [&_code]:text-slate-700 dark:text-slate-300 dark:[&_p]:text-slate-300 dark:[&_h1]:text-white dark:[&_h2]:text-white dark:[&_h3]:text-white dark:[&_strong]:text-white dark:[&_a]:text-blue-400 dark:[&_code]:text-sky-300 dark:[&_pre]:bg-slate-900">
          {selectedTicket.description ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml urlTransform={safeMarkdownUrlTransform}>
              {selectedTicket.description}
            </ReactMarkdown>
          ) : (
            <p className="italic text-sm text-slate-400 dark:text-slate-600">{t('supportTickets.noDescription')}</p>
          )}
        </div>
      </section>

      <SupportTicketRoutingCard ticket={selectedTicket} locale={locale} />

      <section aria-label={translate(locale, 'supportUx.information')}>
        <h3 className="mb-3 text-xs font-semibold uppercase text-tr-text-tertiary">
          {translate(locale, 'supportUx.information')}
        </h3>
        <dl className="grid gap-3 sm:grid-cols-2">
          {metadataRows.map(row => (
            <div key={row.label}>
              <dt className="text-xs font-medium text-tr-text-tertiary">{row.label}</dt>
              <dd className="mt-1 text-sm font-medium text-tr-text-secondary">{row.value}</dd>
            </div>
          ))}
        </dl>
        {tags.length > 0 ? (
          <div className="mt-4 border-t pt-3 border-tr-border">
            <div className="text-xs font-medium text-tr-text-tertiary">{translate(locale, 'supportUx.tags')}</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {tags.map(tag => (
                <span
                  key={tag}
                  className="rounded-md px-2 py-1 text-xs font-semibold bg-tr-surface-hover text-tr-text-secondary"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
