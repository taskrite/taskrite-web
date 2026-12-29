import React from 'react';
import clsx from 'clsx';
import LockOutlinedIcon from '@/components/icons/material/LockOutlined';
import BoltRoundedIcon from '@/components/icons/material/BoltRounded';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CustomerDeskMessage, CustomerTicketAttachment, Theme } from '../types';
import { AttachmentChips } from './attachments';
import {
  deskText,
  describeDeskEvent,
  formatDayLabel,
  formatTime,
  formatDateTime,
  messageDayKey,
  parseSystemEvent,
  type TeamMemberOption,
} from '../utils/deskModel';
import { DaySeparator } from './DaySeparator';
import { InitialsAvatar } from './DeskPrimitives';

export function TicketConversation({
  theme,
  locale,
  messages,
  currentUserId,
  member,
  onDownloadAttachment,
}: {
  theme: Theme;
  locale: string;
  messages: CustomerDeskMessage[];
  currentUserId: number | null;
  member: (userId?: number | null) => TeamMemberOption | undefined;
  onDownloadAttachment: (attachment: CustomerTicketAttachment) => Promise<void>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => deskText(locale, key, params);
  const memberName = (id: number | null) => {
    if (!id) return t('someone');
    if (id === currentUserId) return t('you');
    return member(id)?.name ?? t('unknownUser', { id });
  };

  let previousDay = '';
  return (
    <ol className="space-y-3" aria-label={t('conversation')}>
      {messages.map(message => {
        const day = messageDayKey(message.createdAt);
        const separator =
          day && day !== previousDay ? (
            <DaySeparator key={`day-${day}`} theme={theme} label={formatDayLabel(locale, message.createdAt, t)} />
          ) : null;
        previousDay = day || previousDay;

        if (message.senderType === 'system') {
          const event = parseSystemEvent(message.messageBody);
          const text = event ? describeDeskEvent(locale, event, memberName) : message.messageBody;
          return (
            <React.Fragment key={message.id}>
              {separator}
              <li className="flex justify-center">
                <span
                  className={clsx(
                    'inline-flex max-w-[90%] items-center gap-1.5 rounded-full border px-3 py-1 text-[12px]',
                    workspace.badge,
                  )}
                  title={formatDateTime(locale, message.createdAt)}
                >
                  <BoltRoundedIcon aria-hidden="true" sx={{ fontSize: 13 }} />
                  <span className="truncate">{text}</span>
                  <span className={workspace.textMuted}>· {formatTime(locale, message.createdAt)}</span>
                </span>
              </li>
            </React.Fragment>
          );
        }

        if (message.isInternal) {
          return (
            <React.Fragment key={message.id}>
              {separator}
              <li
                className={clsx(
                  'rounded-xl border px-4 py-3',
                  theme === 'dark' ? 'border-amber-500/25 bg-amber-500/10' : 'border-amber-200 bg-amber-50',
                )}
              >
                <div className="flex items-center gap-2 text-xs">
                  <LockOutlinedIcon
                    aria-hidden="true"
                    className="text-amber-600 dark:text-amber-300"
                    sx={{ fontSize: 14 }}
                  />
                  <span className="font-semibold text-amber-800 dark:text-amber-200">{t('internalNote')}</span>
                  <span className={workspace.textSecondary}>· {message.senderName}</span>
                  <span
                    className={clsx('ml-auto', workspace.textMuted)}
                    title={formatDateTime(locale, message.createdAt)}
                  >
                    {formatTime(locale, message.createdAt)}
                  </span>
                </div>
                {message.messageBody ? (
                  <p
                    className={clsx(
                      'mt-1.5 whitespace-pre-wrap break-words text-sm leading-6',
                      workspace.textBodyMuted,
                    )}
                  >
                    {message.messageBody}
                  </p>
                ) : null}
                <AttachmentChips
                  theme={theme}
                  locale={locale}
                  attachments={message.attachments}
                  onDownload={onDownloadAttachment}
                />
              </li>
            </React.Fragment>
          );
        }

        const fromTeam = message.senderType === 'operations';
        return (
          <React.Fragment key={message.id}>
            {separator}
            <li className={clsx('flex gap-3', fromTeam && 'flex-row-reverse')}>
              <InitialsAvatar name={message.senderName} size="sm" className="mt-0.5" />
              <div className={clsx('min-w-0 max-w-[85%]', fromTeam && 'text-right')}>
                <div className={clsx('flex items-baseline gap-2 text-xs', fromTeam && 'flex-row-reverse')}>
                  <span className={clsx('font-semibold', workspace.textPrimary)}>{message.senderName}</span>
                  <span className={workspace.textMuted} title={formatDateTime(locale, message.createdAt)}>
                    {formatTime(locale, message.createdAt)}
                  </span>
                </div>
                <div
                  className={clsx(
                    'mt-1 inline-block rounded-2xl border px-4 py-2.5 text-left text-sm leading-6',
                    fromTeam
                      ? theme === 'dark'
                        ? 'rounded-tr-md border-blue-500/25 bg-blue-500/15 text-slate-100'
                        : 'rounded-tr-md border-blue-100 bg-blue-50 text-slate-800'
                      : theme === 'dark'
                        ? 'rounded-tl-md border-slate-700 bg-slate-800/70 text-slate-100'
                        : 'rounded-tl-md border-slate-200 bg-white text-slate-800',
                  )}
                >
                  {message.messageBody ? (
                    <p className="whitespace-pre-wrap break-words">{message.messageBody}</p>
                  ) : null}
                </div>
                <AttachmentChips
                  theme={theme}
                  locale={locale}
                  attachments={message.attachments}
                  onDownload={onDownloadAttachment}
                  align={fromTeam ? 'end' : 'start'}
                />
              </div>
            </li>
          </React.Fragment>
        );
      })}
    </ol>
  );
}
