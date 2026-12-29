import React from 'react';
import clsx from 'clsx';
import SendRoundedIcon from '@/components/icons/material/SendRounded';
import TaskAltRoundedIcon from '@/components/icons/material/TaskAltRounded';
import ReplayRoundedIcon from '@/components/icons/material/ReplayRounded';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { usePortalReply } from '../../hooks/usePortalReply';
import {
  CUSTOMER_TICKET_LIMITS,
  type CustomerTicketAttachmentPolicy,
  type CustomerTicketStatus,
  type Theme,
} from '../../types';
import { attachmentText } from '../../utils/attachmentRules';
import { AttachmentTray } from '../attachments';
import { inputClass } from '../DeskPrimitives';
import { isDone, portalText } from '../../utils/deskModel';

/** Reply box of the opened request, with the buttons that resolve or reopen it. */
export function PortalReply({
  theme,
  locale,
  status,
  policy,
  reply,
  statusBusy,
  onResolve,
  onReopen,
}: {
  theme: Theme;
  locale: string;
  status: CustomerTicketStatus;
  policy: CustomerTicketAttachmentPolicy | null;
  reply: ReturnType<typeof usePortalReply>;
  statusBusy: boolean;
  onResolve: () => void;
  onReopen: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);
  const done = isDone(status);
  const hint = () => {
    if (reply.tooLong) return t('tooLong', { max: CUSTOMER_TICKET_LIMITS.body });
    if (reply.files.uploading) return attachmentText(locale, 'waitForUploads');
    return done ? t('replyReopens') : t('replyHint');
  };
  return (
    <div className={clsx('border-t px-5 py-4 sm:px-6', workspace.border)}>
      <label htmlFor="portal-reply" className={clsx('text-[13px] font-semibold', workspace.textLabel)}>
        {t('replyLabel')}
      </label>
      <textarea
        id="portal-reply"
        rows={3}
        value={reply.body}
        onChange={event => reply.setBody(event.target.value)}
        onKeyDown={event => {
          if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
            event.preventDefault();
            void reply.send();
          }
        }}
        placeholder={t('replyPlaceholder')}
        aria-invalid={reply.tooLong || undefined}
        className={clsx('mt-1.5', inputClass(theme, reply.tooLong))}
      />
      <div className="mt-2">
        <AttachmentTray
          theme={theme}
          locale={locale}
          policy={policy}
          controller={reply.files}
          inputId="portal-reply-files"
        />
      </div>
      <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className={clsx('text-[12px]', reply.tooLong ? 'font-semibold text-red-600' : workspace.textMuted)}>
          {hint()}
        </p>
        <div className="flex flex-wrap justify-end gap-2">
          {done ? (
            <EnterpriseButton theme={theme} size="compact" busy={statusBusy} onClick={onReopen}>
              <ReplayRoundedIcon sx={{ fontSize: 15 }} />
              {t('reopen')}
            </EnterpriseButton>
          ) : (
            <EnterpriseButton theme={theme} size="compact" disabled={statusBusy} onClick={onResolve}>
              <TaskAltRoundedIcon sx={{ fontSize: 15 }} />
              {t('markResolved')}
            </EnterpriseButton>
          )}
          <EnterpriseButton
            theme={theme}
            size="compact"
            variant="primary"
            busy={reply.sending}
            disabled={!reply.canSend}
            onClick={reply.send}
          >
            <SendRoundedIcon sx={{ fontSize: 15 }} />
            {reply.sending ? t('sending') : t('send')}
          </EnterpriseButton>
        </div>
      </div>
    </div>
  );
}
