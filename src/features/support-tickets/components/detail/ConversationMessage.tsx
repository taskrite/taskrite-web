import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import UserAvatar from '@/components/ui/UserAvatar';
import { translate, translateFor } from '@/i18n';
import { safeMarkdownUrlTransform } from '@/lib/security/markdownSecurity';
import { safeHttpUrl } from '@/lib/security/navigationSecurity';
import { DEPARTMENT_COLORS } from '../../constants';
import type { TicketResponse } from '../../types';
import { isInternalNote, visibleContent } from '../../utils/conversation';

type AuthorKind = 'own' | 'team' | 'other';

const NOTE_TONE = 'border-amber-200 bg-amber-50 dark:border-amber-800/60 dark:bg-amber-400/10';
const AUTHOR_TONES: Record<AuthorKind, string> = {
  own: 'border-blue-200 bg-blue-50/70 dark:border-blue-900/70 dark:bg-blue-950/35',
  team: 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800/60',
  other: 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40',
};

type Props = {
  response: TicketResponse;
  /** Follows another message of the same author closely enough to be shown as one block. */
  continuation: boolean;
  currentUserId?: number | null;
  /** Replies from this department are the support team's own. */
  teamDepartment: string;
  formatDateTime: (dateString: string) => string;
  isDark: boolean;
  locale: string;
  t: (key: string) => string;
};

function authorKind({ author, origin }: TicketResponse, teamDepartment: string, userId?: number | null): AuthorKind {
  if ((origin ?? 'human') !== 'human') return 'other';
  if (userId != null && author.id === userId) return 'own';
  return author.department && author.department === teamDepartment ? 'team' : 'other';
}

export default function ConversationMessage({
  response,
  continuation,
  currentUserId,
  teamDepartment,
  formatDateTime,
  isDark,
  locale,
  t,
}: Props) {
  const isTr = locale.toLowerCase().startsWith('tr');
  const content = visibleContent(response);

  if (response.origin === 'system')
    return (
      <div
        role="note"
        className="border-l-2 px-3 py-2 text-xs border-slate-300 text-slate-600 dark:border-slate-700 dark:text-slate-400"
      >
        <strong>{translateFor(isTr, 'ui.supportTicketResponsesTab.system')}</strong>
        <time dateTime={response.createdAt} className="ml-3">
          {formatDateTime(response.createdAt)}
        </time>
        <p className="mt-1 whitespace-pre-wrap break-words">{content}</p>
      </div>
    );

  const internalNote = isInternalNote(response);
  const isAutomation = response.origin === 'automation';
  const isLegacy = response.origin === 'legacy';
  const author = authorKind(response, teamDepartment, currentUserId);
  const messageTone = internalNote ? NOTE_TONE : AUTHOR_TONES[author];
  let authorName = response.author.name;
  let originLabel: string | null = null;
  if (isAutomation) {
    authorName = t('supportTickets.automationSystem');
    originLabel = authorName;
  } else if (isLegacy) {
    authorName = translateFor(isTr, 'ui.supportTicketResponsesTab.legacyResponse');
    originLabel = translateFor(isTr, 'ui.supportTicketResponsesTab.legacy');
  }

  return (
    <div
      data-continuation={continuation || undefined}
      className={`support-message-row flex ${author === 'own' ? 'justify-end' : 'justify-start'}`}
    >
      <article
        data-kind={internalNote ? 'internal-note' : 'reply'}
        data-author={author}
        className={`support-conversation-message min-w-0 w-fit max-w-full sm:max-w-[min(96%,800px)] overflow-hidden rounded-md border px-3 py-2 ${messageTone}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            {isAutomation ? (
              <div className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                {translate(locale, 'supportDetail.systemShort')}
              </div>
            ) : (
              <UserAvatar
                displayName={response.author.name}
                profileImageUrl={response.author.avatarUrl ?? response.author.profileImageUrl ?? null}
                size="sm"
                isDark={isDark}
                className="h-7 w-7"
              />
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="break-words [overflow-wrap:anywhere] text-sm font-semibold text-tr-text-primary">
                  {authorName}
                </span>
                {response.author.department ? (
                  <span
                    className={`max-w-full break-words [overflow-wrap:anywhere] text-[11px] px-1.5 py-0.5 rounded font-semibold ${DEPARTMENT_COLORS[response.author.department] || 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400'}`}
                  >
                    {response.author.department}
                  </span>
                ) : null}
                {internalNote ? (
                  <span className="rounded-md px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                    {translate(locale, 'supportUx.legacyNote')}
                  </span>
                ) : null}
                {originLabel ? (
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${isAutomation ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300' : 'bg-tr-surface-hover text-tr-text-tertiary'}`}
                  >
                    {originLabel}
                  </span>
                ) : null}
              </div>
              <time dateTime={response.createdAt} className="text-[11px] text-tr-text-tertiary">
                {formatDateTime(response.createdAt)}
              </time>
            </div>
          </div>
          {response.attachments?.length ? (
            <span className="rounded-md px-2 py-1 text-[11px] font-semibold bg-tr-surface-hover text-tr-text-tertiary">
              {response.attachments.length} {translate(locale, 'ui.supportTicketResponsesTab.attachments')}
            </span>
          ) : null}
        </div>
        <div className="min-w-0 pt-1.5 sm:pl-9">
          <div className="prose prose-sm max-w-none break-words [overflow-wrap:anywhere] [&_p]:my-1 [&_pre]:max-w-full [&_pre]:overflow-x-auto [&_table]:block [&_table]:max-w-full [&_table]:overflow-x-auto [&_img]:max-w-full prose-slate [&_p]:text-slate-700 dark:text-slate-300 dark:[&_p]:text-slate-300 dark:[&_strong]:text-white dark:[&_a]:text-blue-400 dark:[&_code]:text-sky-300 dark:[&_pre]:bg-slate-900/80">
            <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml urlTransform={safeMarkdownUrlTransform}>
              {content}
            </ReactMarkdown>
          </div>
          {response.attachments?.length ? (
            <div className="mt-3 border-t pt-2 border-slate-100 dark:border-slate-800">
              <div className="flex flex-wrap gap-2">
                {response.attachments.map(attachment => (
                  <a
                    key={attachment.id}
                    href={safeHttpUrl(attachment.url)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex max-w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition border-tr-border bg-tr-surface-muted text-tr-text-secondary hover:bg-tr-surface-hover"
                  >
                    <svg className="h-3.5 w-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={1.8}
                        d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828L18 9.828a4 4 0 10-5.657-5.657L5.757 10.757a6 6 0 108.486 8.486L20.5 12.986"
                      />
                    </svg>
                    <span className="truncate">{attachment.name}</span>
                    {attachment.size ? (
                      <span className="shrink-0 font-medium text-tr-text-tertiary">{attachment.size}</span>
                    ) : null}
                  </a>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </article>
    </div>
  );
}
