import React from 'react';
import clsx from 'clsx';
import AttachFileRoundedIcon from '@/components/icons/material/AttachFileRounded';
import CloseRoundedIcon from '@/components/icons/material/CloseRounded';
import ReplayRoundedIcon from '@/components/icons/material/ReplayRounded';
import ImageOutlinedIcon from '@/components/icons/material/ImageOutlined';
import PictureAsPdfOutlinedIcon from '@/components/icons/material/PictureAsPdfOutlined';
import DescriptionOutlinedIcon from '@/components/icons/material/DescriptionOutlined';
import TableChartOutlinedIcon from '@/components/icons/material/TableChartOutlined';
import InsertDriveFileOutlinedIcon from '@/components/icons/material/InsertDriveFileOutlined';
import LockOutlinedIcon from '@/components/icons/material/LockOutlined';
import FileDownloadOutlinedIcon from '@/components/icons/material/FileDownloadOutlined';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { useAttachmentUploads } from '../hooks/useAttachmentUploads';
import type { CustomerTicketAttachment, CustomerTicketAttachmentPolicy, Theme } from '../types';
import { attachmentText, extensionOf, formatBytes } from '../utils/attachmentRules';

function iconFor(mimeType: string, name: string) {
  const extension = extensionOf(name);
  if (mimeType.startsWith('image/')) return <ImageOutlinedIcon sx={{ fontSize: 18 }} />;
  if (extension === '.pdf') return <PictureAsPdfOutlinedIcon sx={{ fontSize: 18 }} />;
  if (extension === '.xlsx') return <TableChartOutlinedIcon sx={{ fontSize: 18 }} />;
  if (extension === '.docx' || extension === '.txt') return <DescriptionOutlinedIcon sx={{ fontSize: 18 }} />;
  return <InsertDriveFileOutlinedIcon sx={{ fontSize: 18 }} />;
}

/** Attach button + pending upload chips for a composer. */
export function AttachmentTray({
  theme,
  locale,
  policy,
  controller,
  disabled,
  inputId,
}: {
  theme: Theme;
  locale: string;
  policy: CustomerTicketAttachmentPolicy | null;
  controller: ReturnType<typeof useAttachmentUploads>;
  disabled?: boolean;
  inputId: string;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => attachmentText(locale, key, params);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          multiple
          hidden
          accept={(policy?.allowedExtensions ?? []).join(',')}
          onChange={event => {
            if (event.target.files?.length) controller.add(event.target.files);
            event.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={disabled || !policy}
          onClick={() => inputRef.current?.click()}
          className={clsx(
            'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium transition-colors disabled:opacity-50',
            workspace.buttonGhost,
          )}
        >
          <AttachFileRoundedIcon sx={{ fontSize: 17 }} />
          {t('attach')}
        </button>
        {policy ? (
          <span className={clsx('text-[12px]', workspace.textMuted)}>
            {t('attachHint', { count: policy.maxFilesPerMessage, size: formatBytes(locale, policy.maxFileBytes) })}
          </span>
        ) : null}
      </div>
      {controller.items.length ? (
        <ul className="flex flex-wrap gap-2" aria-live="polite">
          {controller.items.map(item => (
            <li
              key={item.id}
              className={clsx(
                'flex max-w-full items-center gap-2 rounded-lg border py-1.5 pl-2.5 pr-1 text-xs',
                item.status === 'failed'
                  ? 'border-red-300 bg-red-50 text-red-800 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200'
                  : clsx(workspace.border, workspace.pageAltBg),
              )}
              title={item.error}
            >
              <span className={item.status === 'failed' ? '' : workspace.textMuted}>
                {iconFor(item.file.type, item.file.name)}
              </span>
              <span className="min-w-0">
                <span
                  className={clsx(
                    'block max-w-[220px] truncate font-medium',
                    item.status === 'failed' ? '' : workspace.textPrimary,
                  )}
                >
                  {item.file.name}
                </span>
                <span className={clsx('block', item.status === 'failed' ? '' : workspace.textMuted)}>
                  {item.status === 'uploading'
                    ? t('uploading')
                    : item.status === 'failed'
                      ? (item.error ?? t('failed'))
                      : formatBytes(locale, item.file.size)}
                </span>
              </span>
              {item.status === 'uploading' ? (
                <span
                  aria-hidden="true"
                  className="mx-1.5 h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
                />
              ) : null}
              {item.status === 'failed' && item.retryable ? (
                <button
                  type="button"
                  onClick={() => controller.retry(item.id)}
                  aria-label={t('retry')}
                  title={t('retry')}
                  className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-black/5"
                >
                  <ReplayRoundedIcon sx={{ fontSize: 14 }} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => controller.discard(item.id)}
                aria-label={`${t('remove')}: ${item.file.name}`}
                title={t('remove')}
                className="inline-flex h-6 w-6 items-center justify-center rounded hover:bg-black/5"
              >
                <CloseRoundedIcon sx={{ fontSize: 14 }} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Files shared on a message. Downloads go through the caller (authorized fetch, then save). */
export function AttachmentChips({
  theme,
  locale,
  attachments,
  onDownload,
  align = 'start',
  inverted = false,
}: {
  theme: Theme;
  locale: string;
  attachments?: CustomerTicketAttachment[];
  onDownload: (attachment: CustomerTicketAttachment) => void;
  align?: 'start' | 'end';
  inverted?: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  const [busyKey, setBusyKey] = React.useState<string | null>(null);
  if (!attachments?.length) return null;
  return (
    <ul className={clsx('mt-2 flex flex-wrap gap-2', align === 'end' && 'justify-end')}>
      {attachments.map(attachment => (
        <li key={attachment.key}>
          <button
            type="button"
            disabled={busyKey === attachment.key}
            onClick={async () => {
              setBusyKey(attachment.key);
              try {
                await Promise.resolve(onDownload(attachment));
              } finally {
                setBusyKey(null);
              }
            }}
            title={`${attachmentText(locale, 'download')}: ${attachment.name}`}
            className={clsx(
              'group flex max-w-[280px] items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors disabled:opacity-60',
              inverted
                ? 'border-white/30 bg-white/10 text-white hover:bg-white/20'
                : clsx(
                    workspace.border,
                    workspace.pageAltBg,
                    theme === 'dark' ? 'hover:bg-slate-800' : 'hover:bg-slate-50',
                  ),
            )}
          >
            <span className={inverted ? '' : workspace.textMuted}>{iconFor(attachment.mimeType, attachment.name)}</span>
            <span className="min-w-0">
              <span className={clsx('block truncate font-medium', inverted ? '' : workspace.textPrimary)}>
                {attachment.name}
              </span>
              <span className={clsx('flex items-center gap-1', inverted ? 'text-white/80' : workspace.textMuted)}>
                {formatBytes(locale, attachment.size)}
                {attachment.isInternal ? (
                  <>
                    <span>·</span>
                    <LockOutlinedIcon sx={{ fontSize: 11 }} />
                    {attachmentText(locale, 'internalFile')}
                  </>
                ) : null}
              </span>
            </span>
            {busyKey === attachment.key ? (
              <span
                aria-hidden="true"
                className="ml-1 h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
              />
            ) : (
              <FileDownloadOutlinedIcon className="ml-1 opacity-60 group-hover:opacity-100" sx={{ fontSize: 16 }} />
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
