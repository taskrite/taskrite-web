import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate } from '@/i18n';
import { parseBusinessTimestamp, localDayKey } from '@/lib/format/businessTime';
import { safeMarkdownUrlTransform } from '@/lib/security/markdownSecurity';
import type { SupportTicket } from '../../types';
import { continuesPrevious } from '../../utils/conversation';
import ConversationMessage from './ConversationMessage';

type SupportTicketResponsesTabProps = {
  formatDateTime: (dateString: string) => string;
  isDark: boolean;
  locale: string;
  responsesListRef: React.RefObject<HTMLDivElement | null>;
  selectedTicket: SupportTicket;
  t: (key: string) => string;
  user?: { userId?: number | null } | null;
};

/** "Today", "Yesterday" or a date, in the time zone of the device. */
export function conversationDayLabel(value: string, locale: string, now = new Date()) {
  const date = parseBusinessTimestamp(value);
  if (!Number.isFinite(date.getTime())) return '';
  const key = localDayKey(date);
  if (key === localDayKey(now)) return translate(locale, 'supportDetail.today');
  if (key === localDayKey(new Date(now.getTime() - 86_400_000))) return translate(locale, 'supportDetail.yesterday');
  return new Intl.DateTimeFormat(locale.toLowerCase().startsWith('tr') ? 'tr-TR' : 'en-US', {
    day: 'numeric',
    month: 'long',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  }).format(date);
}

function RequestDescription({
  ticket,
  locale,
  formatDateTime,
}: {
  ticket: SupportTicket;
  locale: string;
  formatDateTime: (value: string) => string;
}) {
  const description = ticket.description?.trim();
  return (
    <section className="support-request-description" aria-labelledby={`support-request-description-${ticket.id}`}>
      <header>
        <UserAvatar displayName={ticket.createdBy?.name || '?'} profileImageUrl={null} size="sm" className="h-7 w-7" />
        <div className="min-w-0">
          <h3 id={`support-request-description-${ticket.id}`}>{translate(locale, 'supportDetail.descriptionTitle')}</h3>
          <p>
            {ticket.createdBy?.name
              ? translate(locale, 'supportDetail.openedBy', { name: ticket.createdBy.name })
              : null}
            {ticket.createdBy?.department ? ` · ${ticket.createdBy.department}` : ''} ·{' '}
            <time dateTime={ticket.createdAt}>{formatDateTime(ticket.createdAt)}</time>
          </p>
        </div>
      </header>
      {description ? (
        <div className="support-request-description-body prose prose-sm max-w-none break-words [overflow-wrap:anywhere]">
          <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml urlTransform={safeMarkdownUrlTransform}>
            {description}
          </ReactMarkdown>
        </div>
      ) : (
        <p className="support-request-description-empty">{translate(locale, 'supportDetail.noDescription')}</p>
      )}
    </section>
  );
}

export default function SupportTicketResponsesTab({
  formatDateTime,
  isDark,
  locale,
  responsesListRef,
  selectedTicket,
  t,
  user,
}: SupportTicketResponsesTabProps) {
  const sortedResponses = [...selectedTicket.responses].sort(
    (a, b) => parseBusinessTimestamp(a.createdAt).getTime() - parseBusinessTimestamp(b.createdAt).getTime(),
  );

  return (
    <div className="px-4 py-4 sm:px-6">
      <div className="mx-auto w-full max-w-5xl">
        <RequestDescription ticket={selectedTicket} locale={locale} formatDateTime={formatDateTime} />
      </div>
      {sortedResponses.length > 0 ? (
        <section
          className="mx-auto flex min-h-full w-full max-w-5xl flex-col"
          aria-labelledby={`support-ticket-conversation-${selectedTicket.id}`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id={`support-ticket-conversation-${selectedTicket.id}`}
                className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500"
              >
                {translate(locale, 'ui.supportTicketResponsesTab.conversationTimeline')}
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                {translate(locale, 'ui.supportTicketResponsesTab.customerRepliesSystemEvents')}
              </p>
            </div>
            <span className="rounded-md px-2.5 py-1 text-xs font-semibold bg-slate-100 text-slate-600 dark:bg-slate-900 dark:text-slate-300">
              {sortedResponses.length} {translate(locale, 'ui.supportTicketResponsesTab.events')}
            </span>
          </div>

          <div ref={responsesListRef}>
            <div className="relative">
              <div className="space-y-2">
                {sortedResponses.flatMap((response, index) => {
                  const day = localDayKey(parseBusinessTimestamp(response.createdAt));
                  const previousDay =
                    index > 0 ? localDayKey(parseBusinessTimestamp(sortedResponses[index - 1].createdAt)) : null;
                  const divider =
                    day !== previousDay ? (
                      <div
                        key={`day-${day}-${response.id}`}
                        role="separator"
                        aria-label={conversationDayLabel(response.createdAt, locale)}
                        className="support-day-divider"
                      >
                        <span aria-hidden="true">{conversationDayLabel(response.createdAt, locale)}</span>
                      </div>
                    ) : null;
                  return [
                    divider,
                    <ConversationMessage
                      key={response.id}
                      response={response}
                      continuation={!divider && continuesPrevious(response, sortedResponses[index - 1])}
                      currentUserId={user?.userId}
                      teamDepartment={selectedTicket.toDepartment}
                      formatDateTime={formatDateTime}
                      isDark={isDark}
                      locale={locale}
                      t={t}
                    />,
                  ];
                })}
              </div>
            </div>
          </div>
        </section>
      ) : (
        <div className="flex items-center gap-3 rounded-md border px-4 py-3 border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-500">
          <svg className="h-6 w-6 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
            />
          </svg>
          <div>
            <p className="text-sm font-semibold">{t('supportTickets.detail.noResponses')}</p>
            <p className="mt-0.5 text-xs">{t('supportTickets.noResponsesYet')}</p>
          </div>
        </div>
      )}
    </div>
  );
}
