import React from 'react';
import clsx from 'clsx';
import { Menu, MenuButton, MenuItem, MenuItems } from '@headlessui/react';
import SendRoundedIcon from '@/components/icons/material/SendRounded';
import KeyboardArrowDownRoundedIcon from '@/components/icons/material/KeyboardArrowDownRounded';
import LockOutlinedIcon from '@/components/icons/material/LockOutlined';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import {
  CUSTOMER_TICKET_LIMITS,
  type CustomerTicketAttachment,
  type CustomerTicketAttachmentPolicy,
  type CustomerTicketStatus,
  type Theme,
} from '../types';
import { deskText } from '../utils/deskModel';
import { useAttachmentUploads } from '../hooks/useAttachmentUploads';
import { attachmentText } from '../utils/attachmentRules';
import { AttachmentTray } from './attachments';

type Mode = 'reply' | 'note';

export function TicketComposer({
  theme,
  locale,
  ticketId,
  disabled,
  onReply,
  onNote,
  attachmentPolicy,
  uploadAttachment,
  removeAttachment,
}: {
  theme: Theme;
  locale: string;
  ticketId: number;
  disabled?: boolean;
  onReply: (body: string, status: CustomerTicketStatus, attachmentKeys: string[]) => Promise<boolean>;
  onNote: (body: string, attachmentKeys: string[]) => Promise<boolean>;
  attachmentPolicy: CustomerTicketAttachmentPolicy | null;
  uploadAttachment: (file: File) => Promise<CustomerTicketAttachment>;
  removeAttachment: (key: string) => Promise<void>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => deskText(locale, key, params);
  const drafts = React.useRef(new Map<string, string>());
  const [mode, setMode] = React.useState<Mode>('reply');
  const [body, setBody] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const textareaRef = React.useRef<HTMLTextAreaElement | null>(null);
  const draftKey = `${ticketId}:${mode}`;
  const files = useAttachmentUploads({
    locale,
    policy: attachmentPolicy,
    scopeKey: String(ticketId),
    upload: uploadAttachment,
    remove: removeAttachment,
  });
  const [dragging, setDragging] = React.useState(false);

  React.useEffect(() => {
    setBody(drafts.current.get(draftKey) ?? '');
  }, [draftKey]);

  const update = (value: string) => {
    drafts.current.set(draftKey, value);
    setBody(value);
  };

  const length = body.trim().length;
  const tooLong = body.length > CUSTOMER_TICKET_LIMITS.body;
  const canSend = (length > 0 || files.readyKeys.length > 0) && !files.uploading && !tooLong && !busy && !disabled;

  const submit = async (status?: CustomerTicketStatus) => {
    if (!canSend) return;
    setBusy(true);
    try {
      const keys = files.readyKeys;
      const ok =
        mode === 'note'
          ? await onNote(body.trim(), keys)
          : await onReply(body.trim(), status ?? 'waiting-on-customer', keys);
      if (ok) {
        drafts.current.delete(draftKey);
        files.commit();
        setBody('');
        textareaRef.current?.focus();
      }
    } finally {
      setBusy(false);
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void submit();
    }
  };

  const tabClass = (active: boolean, note = false) =>
    clsx(
      'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-semibold transition-colors',
      active
        ? note
          ? theme === 'dark'
            ? 'bg-amber-500/15 text-amber-200'
            : 'bg-amber-100 text-amber-800'
          : theme === 'dark'
            ? 'bg-slate-800 text-slate-100'
            : 'bg-white text-slate-900 shadow-sm'
        : workspace.textSecondary,
    );

  const isNote = mode === 'note';
  return (
    <div
      className={clsx(
        'relative border-t px-4 py-3 sm:px-5',
        workspace.border,
        isNote && (theme === 'dark' ? 'bg-amber-500/5' : 'bg-amber-50/40'),
      )}
      onDragOver={event => {
        if (event.dataTransfer.types.includes('Files')) {
          event.preventDefault();
          setDragging(true);
        }
      }}
      onDragLeave={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={event => {
        if (event.dataTransfer.files.length) {
          event.preventDefault();
          files.add(event.dataTransfer.files);
        }
        setDragging(false);
      }}
    >
      {dragging ? (
        <div className="pointer-events-none absolute inset-1 z-10 flex items-center justify-center rounded-xl border-2 border-dashed border-blue-500 bg-blue-500/10 text-sm font-semibold text-blue-700 dark:text-blue-200">
          {attachmentText(locale, 'dropHere')}
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label={t('conversation')}
          className={clsx('inline-flex rounded-lg p-0.5', theme === 'dark' ? 'bg-slate-950' : 'bg-slate-100')}
        >
          <button
            type="button"
            role="tab"
            aria-selected={!isNote}
            className={tabClass(!isNote)}
            onClick={() => setMode('reply')}
          >
            {t('replyTab')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isNote}
            className={tabClass(isNote, true)}
            onClick={() => setMode('note')}
          >
            <LockOutlinedIcon aria-hidden="true" sx={{ fontSize: 14 }} />
            {t('noteTab')}
          </button>
        </div>
        <span className={clsx('text-[12px]', isNote ? 'text-amber-700 dark:text-amber-300' : workspace.textMuted)}>
          {isNote ? t('internalNoteHint') : t('replyWillEmail')}
        </span>
      </div>

      <textarea
        ref={textareaRef}
        value={body}
        onChange={event => update(event.target.value)}
        onKeyDown={onKeyDown}
        rows={4}
        disabled={disabled}
        aria-label={isNote ? t('noteTab') : t('replyTab')}
        aria-invalid={tooLong || undefined}
        placeholder={isNote ? t('notePlaceholder') : t('replyPlaceholder')}
        className={clsx(
          'mt-2.5 block w-full resize-y rounded-lg border px-3.5 py-2.5 text-sm leading-6 outline-none',
          workspace.input,
          isNote && (theme === 'dark' ? 'border-amber-500/30' : 'border-amber-300'),
          tooLong && 'border-red-400',
        )}
      />

      <div className="mt-2">
        <AttachmentTray
          theme={theme}
          locale={locale}
          policy={attachmentPolicy}
          controller={files}
          disabled={disabled}
          inputId={`desk-attachments-${ticketId}`}
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <span className={clsx('text-[12px]', tooLong ? 'font-semibold text-red-600' : workspace.textMuted)}>
          {tooLong
            ? t('tooLong', { max: CUSTOMER_TICKET_LIMITS.body })
            : files.uploading
              ? attachmentText(locale, 'waitForUploads')
              : t('shortcutHint')}
          <span className="ml-2 tabular-nums">
            {t('charCount', { count: body.length, max: CUSTOMER_TICKET_LIMITS.body })}
          </span>
        </span>
        {isNote ? (
          <EnterpriseButton
            theme={theme}
            size="compact"
            variant="primary"
            disabled={!canSend}
            busy={busy}
            onClick={() => submit()}
          >
            <LockOutlinedIcon aria-hidden="true" sx={{ fontSize: 15 }} />
            {t('addNote')}
          </EnterpriseButton>
        ) : (
          <div className="inline-flex">
            <EnterpriseButton
              theme={theme}
              size="compact"
              variant="primary"
              className="rounded-r-none"
              disabled={!canSend}
              busy={busy}
              onClick={() => submit('waiting-on-customer')}
            >
              <SendRoundedIcon aria-hidden="true" sx={{ fontSize: 15 }} />
              {t('send')}
            </EnterpriseButton>
            <Menu>
              <MenuButton
                disabled={!canSend}
                aria-label={t('sendOptions')}
                title={t('sendOptions')}
                className="inline-flex min-h-8 items-center rounded-r-md border border-l border-blue-600 border-l-blue-500 bg-blue-600 px-1.5 text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <KeyboardArrowDownRoundedIcon sx={{ fontSize: 18 }} />
              </MenuButton>
              <MenuItems
                anchor="top end"
                className={clsx(
                  'z-50 mb-1 w-72 rounded-lg border p-1 text-[13px] shadow-lg outline-none',
                  workspace.modal,
                )}
              >
                <MenuItem>
                  <button
                    type="button"
                    onClick={() => submit('resolved')}
                    className={clsx(
                      'block w-full rounded-md px-3 py-2 text-left data-[focus]:bg-blue-500/10',
                      workspace.textPrimary,
                    )}
                  >
                    {t('sendAndResolve')}
                  </button>
                </MenuItem>
                <MenuItem>
                  <button
                    type="button"
                    onClick={() => submit('waiting-on-operations')}
                    className={clsx(
                      'block w-full rounded-md px-3 py-2 text-left data-[focus]:bg-blue-500/10',
                      workspace.textPrimary,
                    )}
                  >
                    {t('sendAndKeepOpen')}
                  </button>
                </MenuItem>
              </MenuItems>
            </Menu>
          </div>
        )}
      </div>
    </div>
  );
}
