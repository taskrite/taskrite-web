import React from 'react';
import type { useAppDialog } from '@/context/AppDialogContext';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import type { useWorkspaceAsyncScope } from '@/hooks/useAsyncScope';
import { translateFor } from '@/i18n';
import { ApiError } from '@/lib/api/apiErrors';
import { errorMessage } from '@/lib/api/errorShape';
import { createSupportTicket, uploadTicketCdnFile } from '../api/supportTicketApi';
import type { NewTicketFormState } from '../components/dialogs/NewTicketModal';
import {
  attachmentAllowed,
  attachmentRequestId,
  createTicketWithAttachments,
  type TicketCreateSession,
} from '../utils/createTicketWithAttachments';

const EMPTY_FORM: NewTicketFormState = { title: '', description: '', priority: 'medium', toDepartment: '' };
const EMPTY_SESSION: TicketCreateSession = { ticketId: null, attachments: [] };

type Options = {
  productId: number | null;
  scope: ReturnType<typeof useWorkspaceAsyncScope>;
  authorized: boolean;
  userDepartmentId: number | null;
  /** Per-file limit in bytes (ticket hard cap or plan limit, whichever is smaller). */
  maxFileBytes: number;
  maxFileMb: number;
  dialog: ReturnType<typeof useAppDialog>;
  reloadQueue: () => Promise<void>;
};

/**
 * The "new ticket" dialog. A create whose outcome is unknown keeps its form frozen and its request key, so
 * a retry cannot store the ticket twice; a ticket that was created but misses files only retries the files.
 */
export function useTicketCreation({
  productId,
  scope,
  authorized,
  userDepartmentId,
  maxFileBytes,
  maxFileMb,
  dialog,
  reloadQueue,
}: Options) {
  const { t, locale } = useI18n();
  const { addNotification } = useNotification();
  const [isOpen, setIsOpen] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY_FORM);
  const [session, setSession] = React.useState(EMPTY_SESSION);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string>();
  const [draftLocked, setDraftLocked] = React.useState(false);
  const submitLock = React.useRef(false);
  const requestKey = React.useRef<string | null>(null);
  const uploadAbort = React.useRef<AbortController | null>(null);
  /** When the user last pressed "create"; realtime events right after it are their own ticket. */
  const lastSubmitAt = React.useRef(0);

  const releaseDraft = React.useCallback(() => {
    requestKey.current = null;
    setDraftLocked(false);
  }, []);
  const closeAndReset = React.useCallback(() => {
    releaseDraft();
    setIsOpen(false);
    setError(undefined);
    setSession(EMPTY_SESSION);
    setForm(EMPTY_FORM);
  }, [releaseDraft]);

  React.useLayoutEffect(() => {
    uploadAbort.current?.abort();
    const controller = new AbortController();
    uploadAbort.current = controller;
    submitLock.current = false;
    setSubmitting(false);
    closeAndReset();
    return () => controller.abort();
  }, [scope.key, closeAndReset]);

  const open = React.useCallback(() => setIsOpen(true), []);

  const discardWarning = () => {
    if (session.ticketId) return t('supportWave3.closePartial');
    if (requestKey.current) return t('supportWave5.discardUncertain');
    return translateFor(locale.startsWith('tr'), 'ui.supportTickets.discardUnsavedSupportRequest');
  };

  const requestClose = () =>
    dialog.guard(async () => {
      if (submitLock.current) return;
      const dirty =
        session.attachments.length > 0 ||
        Boolean(form.title || form.description || form.toDepartment || form.priority !== EMPTY_FORM.priority);
      if (dirty && !(await dialog.confirm({ description: discardWarning(), variant: 'danger' }))) return;
      closeAndReset();
    }, undefined);

  const addFiles = (files: File[]) => {
    if (files.some(file => !attachmentAllowed(file, maxFileBytes))) {
      setError(t('supportWave3.invalidFile', { size: maxFileMb }));
      return;
    }
    setError(undefined);
    const added = files.map(file => ({ file, requestId: attachmentRequestId(), status: 'pending' as const }));
    setSession(current => ({ ...current, attachments: [...current.attachments, ...added] }));
  };

  const removeAttachment = (requestId: string) =>
    setSession(current => ({
      ...current,
      attachments: current.attachments.filter(item => item.requestId !== requestId),
    }));

  /** The receiving department, or null after telling the user why the ticket cannot be created. */
  const validTargetDepartment = (): number | null => {
    if (!userDepartmentId) {
      addNotification(t('supportTickets.departmentError') || 'Department bilgisi bulunamadı.', 'error');
      return null;
    }
    const targetDepartmentId = Number(form.toDepartment);
    if (!targetDepartmentId) {
      addNotification(t('supportTickets.modal.required') || 'Please fill in all required fields', 'error');
      return null;
    }
    if (targetDepartmentId === userDepartmentId) {
      addNotification(
        t('supportTickets.modal.ownDepartmentError') || 'Cannot create a ticket for your own department',
        'error',
      );
      return null;
    }
    return targetDepartmentId;
  };

  const createWithAttachments = (workspaceId: number, toDepartment: number, isCurrent: () => boolean) => {
    const idempotencyKey = requestKey.current ?? attachmentRequestId();
    requestKey.current = idempotencyKey;
    setDraftLocked(true);
    const { title, description, priority } = form;
    return createTicketWithAttachments(session, {
      isCurrent,
      update: setSession,
      create: () => createSupportTicket(workspaceId, { title, description, priority, toDepartment }, idempotencyKey),
      upload: (ticketId, item) =>
        uploadTicketCdnFile(workspaceId, ticketId, item.file, {
          requestId: item.requestId,
          signal: uploadAbort.current?.signal,
        }),
    });
  };

  const submit = async (event: React.FormEvent) => {
    lastSubmitAt.current = Date.now();
    event.preventDefault();
    if (submitLock.current) return;
    if (!productId || !authorized) return;
    if (!form.title.trim() || !form.toDepartment) {
      addNotification(t('supportTickets.modal.required') || 'Please fill in all required fields', 'error');
      return;
    }

    const ownsScope = scope.capture();
    const retryingCreate = Boolean(requestKey.current);
    submitLock.current = true;
    setSubmitting(true);
    setError(undefined);
    try {
      const targetDepartmentId = validTargetDepartment();
      if (!targetDepartmentId) return;

      const result = await createWithAttachments(productId, targetDepartmentId, ownsScope);
      if (!ownsScope()) return;
      if (result.attachments.some(item => item.status !== 'uploaded')) {
        setError(t('supportWave3.partialUpload'));
        void reloadQueue();
        return;
      }
      addNotification(t('supportTickets.success.ticketCreated') || 'Ticket created successfully', 'success');
      closeAndReset();
      void reloadQueue();
    } catch (requestError) {
      if (!ownsScope()) return;
      // A definitive validation rejection precedes persistence; uncertain/network failures retain the draft key.
      const rejected = requestError instanceof ApiError && requestError.status === 400;
      if (rejected && !retryingCreate && !session.ticketId) releaseDraft();
      setError(
        errorMessage(requestError) === 'SUPPORT_CREATE_ID_UNAVAILABLE'
          ? t('supportWave3.createUncertain')
          : t('supportTickets.error'),
      );
      console.error('Error creating ticket:', requestError);
    } finally {
      if (ownsScope()) {
        submitLock.current = false;
        setSubmitting(false);
      }
    }
  };

  return {
    isOpen,
    open,
    requestClose,
    closeAndReset,
    form,
    setForm,
    session,
    addFiles,
    removeAttachment,
    submit,
    submitting,
    error,
    draftLocked,
    lastSubmitAt,
  };
}
