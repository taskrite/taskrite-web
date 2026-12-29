import React from 'react';
import clsx from 'clsx';
import SupportAgentOutlinedIcon from '@/components/icons/material/SupportAgentOutlined';
import BoltRoundedIcon from '@/components/icons/material/BoltRounded';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CustomerPortalMessage, CustomerTicketAttachment, Theme } from '../../types';
import { AttachmentChips } from '../attachments';
import { DaySeparator } from '../DaySeparator';
import { InitialsAvatar } from '../DeskPrimitives';
import {
  describePortalEvent,
  formatDateTime,
  formatDayLabel,
  formatTime,
  messageDayKey,
  parseSystemEvent,
  portalText,
} from '../../utils/deskModel';

interface MessageProps {
  theme: Theme;
  locale: string;
  message: CustomerPortalMessage;
}

function SystemMessage({ theme, locale, message, text }: MessageProps & { text: string }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <li className="flex justify-center">
      <span
        className={clsx('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12px]', workspace.badge)}
      >
        <BoltRoundedIcon aria-hidden="true" sx={{ fontSize: 13 }} />
        {text}
        <span className={workspace.textMuted}>· {formatTime(locale, message.createdAt)}</span>
      </span>
    </li>
  );
}

function PersonMessage({ theme, locale, message, onDownload }: MessageProps & { onDownload: DownloadAttachment }) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);
  const own = message.senderType === 'customer';
  return (
    <li className={clsx('flex gap-3', own && 'flex-row-reverse')}>
      {own ? (
        <InitialsAvatar name={message.senderName} size="sm" className="mt-0.5" />
      ) : (
        <span
          aria-hidden="true"
          className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white"
        >
          <SupportAgentOutlinedIcon sx={{ fontSize: 17 }} />
        </span>
      )}
      <div className={clsx('min-w-0 max-w-[85%]', own && 'text-right')}>
        <div className={clsx('flex items-baseline gap-2 text-xs', own && 'flex-row-reverse')}>
          <span className={clsx('font-semibold', workspace.textPrimary)}>
            {own ? t('you') : message.senderName || t('team')}
          </span>
          <span className={workspace.textMuted} title={formatDateTime(locale, message.createdAt)}>
            {formatTime(locale, message.createdAt)}
          </span>
        </div>
        <div
          className={clsx(
            'mt-1 inline-block rounded-2xl px-4 py-2.5 text-left text-sm leading-6',
            own
              ? 'rounded-tr-md bg-blue-600 text-white'
              : theme === 'dark'
                ? 'rounded-tl-md border border-slate-700 bg-slate-800 text-slate-100'
                : 'rounded-tl-md border border-slate-200 bg-slate-50 text-slate-800',
          )}
        >
          {message.messageBody ? <p className="whitespace-pre-wrap break-words">{message.messageBody}</p> : null}
        </div>
        <AttachmentChips
          theme={theme}
          locale={locale}
          attachments={message.attachments}
          onDownload={onDownload}
          align={own ? 'end' : 'start'}
        />
      </div>
    </li>
  );
}

type DownloadAttachment = (attachment: CustomerTicketAttachment) => Promise<void>;

/** The public conversation of a request, by day. Events the customer has no use for are left out. */
export function PortalConversation({
  theme,
  locale,
  messages,
  onDownload,
}: {
  theme: Theme;
  locale: string;
  messages: CustomerPortalMessage[];
  onDownload: DownloadAttachment;
}) {
  let previousDay = '';
  return (
    <ol className="space-y-3">
      {messages.map(message => {
        const day = messageDayKey(message.createdAt);
        const separator =
          day && day !== previousDay ? (
            <DaySeparator
              key={`d-${day}`}
              theme={theme}
              label={formatDayLabel(locale, message.createdAt, key => portalText(locale, key))}
            />
          ) : null;
        previousDay = day || previousDay;
        if (message.senderType === 'system') {
          const event = parseSystemEvent(message.messageBody);
          const text = event ? describePortalEvent(locale, event) : null;
          if (!text) return separator;
          return (
            <React.Fragment key={message.key}>
              {separator}
              <SystemMessage theme={theme} locale={locale} message={message} text={text} />
            </React.Fragment>
          );
        }
        return (
          <React.Fragment key={message.key}>
            {separator}
            <PersonMessage theme={theme} locale={locale} message={message} onDownload={onDownload} />
          </React.Fragment>
        );
      })}
    </ol>
  );
}
