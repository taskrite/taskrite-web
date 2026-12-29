import React from 'react';
import type { useAppDialog } from '@/context/AppDialogContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { translate, translateFor } from '@/i18n';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import { saveBlob } from '@/lib/files/saveBlob';
import { deleteCdnFile, downloadCdnFile, fetchTicketCdnFiles, uploadTicketCdnFile } from '../api/supportTicketApi';
import type { CdnFile, SupportTicket } from '../types';

const BYTES_PER_MB = 1024 * 1024;

type Options = {
  productId: number | null;
  ticket: SupportTicket | null;
  /** Plan limit per file; undefined while unknown, and then only the server checks it. */
  maxUploadMb?: number | null;
  dialog: ReturnType<typeof useAppDialog>;
  /** Uploads and deletions add entries to the ticket history. */
  reloadHistory: (ticketId: number) => Promise<void>;
};

export function useTicketAttachments({ productId, ticket, maxUploadMb, dialog, reloadHistory }: Options) {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [files, setFiles] = React.useState<CdnFile[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [uploading, setUploading] = React.useState(false);
  const [dragOver, setDragOver] = React.useState(false);
  const notifyError = (error: unknown) =>
    addNotification(getApiErrorMessage(error, { locale, operation: 'support.manage' }), 'error');

  const load = async (ticketId: number) => {
    if (!productId) return;
    setLoading(true);
    try {
      setFiles(await fetchTicketCdnFiles(productId, ticketId));
    } catch {
      setFiles([]);
    } finally {
      setLoading(false);
    }
  };
  const clear = React.useCallback(() => setFiles([]), []);

  const upload = async (file: File) => {
    if (!ticket || !productId) return;
    if (typeof maxUploadMb === 'number' && file.size > maxUploadMb * BYTES_PER_MB) {
      addNotification(
        translate(locale, 'common.fileTooLarge', { size: (file.size / BYTES_PER_MB).toFixed(1), max: maxUploadMb }),
        'error',
      );
      return;
    }
    setUploading(true);
    try {
      const uploaded = await uploadTicketCdnFile(productId, ticket.id, file);
      setFiles(previous => [uploaded, ...previous]);
      await reloadHistory(ticket.id);
      addNotification(translate(locale, 'supportTickets.fileUploaded'), 'success');
    } catch (error) {
      notifyError(error);
    } finally {
      setUploading(false);
    }
  };

  const remove = (fileId: number) =>
    dialog.guard(async () => {
      if (!productId) return;
      const confirmed = await dialog.confirm({
        description: translateFor(locale.startsWith('tr'), 'ui.supportTickets.deleteDocument'),
        variant: 'danger',
      });
      if (!confirmed) return;
      setFiles(previous => previous.filter(file => file.id !== fileId));
      try {
        await deleteCdnFile(productId, fileId);
        if (ticket) await reloadHistory(ticket.id);
      } catch (error) {
        if (ticket) void load(ticket.id);
        notifyError(error);
      }
    }, undefined);

  const download = async (fileId: number, fileName: string) => {
    try {
      saveBlob(await downloadCdnFile(fileId), fileName);
    } catch (error) {
      console.error('CDN file download error:', error);
      notifyError(error);
    }
  };

  return { files, loading, uploading, dragOver, setDragOver, load, clear, upload, remove, download };
}
