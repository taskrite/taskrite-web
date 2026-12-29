import React from 'react';
import {
  addCustomerTicketInternalNote,
  assignCustomerTicket,
  deleteDeskAttachment,
  downloadDeskAttachment,
  sendOperationsCustomerTicketMessage,
  updateOperationsCustomerTicket,
  uploadDeskAttachment,
} from '../api/customerTicketing';
import type {
  CustomerTicketAttachment,
  CustomerTicketAttachmentPolicy,
  CustomerTicketPriority,
  CustomerTicketStatus,
} from '../types';
import { saveBlob } from '@/lib/files/saveBlob';
import { attachmentText } from '../utils/attachmentRules';
import { deskText } from '../utils/deskModel';
import type { useDeskInbox } from './useDeskInbox';
import type { DeskContext } from './useDeskNotices';
import type { useDeskTicket } from './useDeskTicket';

const PREVIEW_LENGTH = 180;

/** Everything staff can do with the opened ticket: reply, note, status, priority, assignee and files. */
export function useDeskTicketActions(
  { productId, scope, locale, notices }: DeskContext,
  { view, loadSummary, loadList, patchItem }: ReturnType<typeof useDeskInbox>,
  { selectedId, detail, setDetail, load }: ReturnType<typeof useDeskTicket>,
  attachmentPolicy: CustomerTicketAttachmentPolicy | null,
) {
  const [updating, setUpdating] = React.useState(false);
  React.useLayoutEffect(() => {
    setUpdating(false);
  }, [scope.key, scope.enabled]);

  const refreshAfterMutation = (ticketId: number) => {
    void loadSummary();
    void loadList('silent');
    void load(ticketId, true);
  };

  const reply = async (body: string, status: CustomerTicketStatus, attachmentKeys: string[]) => {
    if (!productId || !detail) return false;
    const ownsScope = scope.capture();
    const ticketId = detail.id;
    try {
      const saved = await sendOperationsCustomerTicketMessage(productId, ticketId, {
        messageBody: body,
        status,
        attachmentKeys,
      });
      if (!ownsScope()) return false;
      patchItem(ticketId, {
        status,
        lastSenderType: 'operations',
        preview: body
          ? body.slice(0, PREVIEW_LENGTH)
          : attachmentText(locale, 'filesCount', { count: attachmentKeys.length }),
        lastMessageAt: new Date().toISOString(),
      });
      if (saved.emailDeliveryFailed) notices.announce(deskText(locale, 'replySavedEmailFailed'), 'warning');
      else notices.announce(deskText(locale, 'replySent'));
      refreshAfterMutation(ticketId);
      return true;
    } catch (error) {
      if (ownsScope()) notices.notifySendError(error, attachmentPolicy);
      return false;
    }
  };

  const addNote = async (body: string, attachmentKeys: string[]) => {
    if (!productId || !detail) return false;
    const ownsScope = scope.capture();
    try {
      const updated = await addCustomerTicketInternalNote(productId, detail.id, body, attachmentKeys);
      if (!ownsScope()) return false;
      setDetail(updated);
      notices.announce(deskText(locale, 'noteAdded'));
      return true;
    } catch (error) {
      if (ownsScope()) notices.notifySendError(error, attachmentPolicy);
      return false;
    }
  };

  const update = async (patch: { status?: CustomerTicketStatus; priority?: CustomerTicketPriority }) => {
    if (!productId || !detail) return;
    const ownsScope = scope.capture();
    const ticketId = detail.id;
    const previous = detail;
    setUpdating(true);
    setDetail({ ...detail, ...patch });
    patchItem(ticketId, patch);
    try {
      const saved = await updateOperationsCustomerTicket(productId, ticketId, patch);
      if (!ownsScope()) return;
      if (saved.emailDeliveryFailed) notices.announce(deskText(locale, 'updateSavedEmailFailed'), 'warning');
      else notices.announce(deskText(locale, 'ticketUpdated'));
      refreshAfterMutation(ticketId);
    } catch (error) {
      if (!ownsScope()) return;
      setDetail(previous);
      patchItem(ticketId, { status: previous.status, priority: previous.priority });
      notices.notifyError(error);
    } finally {
      if (ownsScope()) setUpdating(false);
    }
  };

  const assign = async (assignedUserId: number | null) => {
    if (!productId || !detail) return;
    const ownsScope = scope.capture();
    const ticketId = detail.id;
    setUpdating(true);
    try {
      const updated = await assignCustomerTicket(productId, ticketId, assignedUserId);
      if (!ownsScope()) return;
      setDetail(updated);
      patchItem(ticketId, { assignedUserId: updated.assignedUserId ?? null });
      notices.announce(deskText(locale, 'assigneeUpdated'));
      void loadSummary();
      if (view === 'mine' || view === 'unassigned') void loadList('silent');
    } catch (error) {
      if (ownsScope()) notices.notifyError(error);
    } finally {
      if (ownsScope()) setUpdating(false);
    }
  };

  const uploadAttachment = React.useCallback(
    (file: File) => {
      if (!productId || !selectedId) return Promise.reject(new Error('No ticket selected'));
      return uploadDeskAttachment(productId, selectedId, file);
    },
    [productId, selectedId],
  );
  const removeAttachment = React.useCallback(
    async (key: string) => {
      if (productId) await deleteDeskAttachment(productId, key);
    },
    [productId],
  );
  const downloadAttachment = async (attachment: CustomerTicketAttachment) => {
    if (!productId) return;
    try {
      saveBlob(await downloadDeskAttachment(productId, attachment.key), attachment.name);
    } catch {
      notices.notifyFailure(attachmentText(locale, 'downloadFailed'));
    }
  };

  return { updating, reply, addNote, update, assign, uploadAttachment, removeAttachment, downloadAttachment };
}
