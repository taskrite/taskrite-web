import ConfirmationNumberOutlinedIcon from '@/components/icons/material/ConfirmationNumberOutlined';
import { translate, translateFor } from '@/i18n';
import React from 'react';
import type { Department } from '../../types';
import { useDialogFocus } from '@/hooks/useDialogFocus';
import { DialogNotificationRegion } from '@/components/feedback/NotificationSurface';
import type { PendingTicketAttachment } from '../../utils/createTicketWithAttachments';
import NewTicketAttachments from './NewTicketAttachments';

export type NewTicketFormState = {
  title: string;
  description: string;
  priority: 'medium' | 'low' | 'high' | 'critical';
  toDepartment: string;
};

type NewTicketModalProps = {
  draftLocked?: boolean;
  /** Effective per-file limit in MB (ticket hard cap and plan limit, whichever is smaller). */
  maxFileMb?: number;
  attachments?: PendingTicketAttachment[];
  createdTicketId?: number | null;
  onFilesSelected?: (files: File[]) => void;
  onRemoveAttachment?: (requestId: string) => void;
  onOpenCreatedTicket?: () => void;
  submitting?: boolean;
  error?: string;
  availableDepartments: Department[];
  formData: NewTicketFormState;
  locale: string;
  modalField: string;
  modalLabel: string;
  modalShell: string;
  nativeOptionStyle: React.CSSProperties;
  nativeSelectThemeStyle: React.CSSProperties;
  onClose: () => void;
  onSubmit: (event: React.FormEvent) => void;
  setFormData: React.Dispatch<React.SetStateAction<NewTicketFormState>>;
  t: (key: string) => string;
  userDepartmentId: number | null;
  userDepartmentName: string;
};

export default function NewTicketModal({
  draftLocked = false,
  maxFileMb = 50,
  attachments = [],
  createdTicketId,
  onFilesSelected,
  onRemoveAttachment,
  onOpenCreatedTicket,
  submitting = false,
  error,
  availableDepartments,
  formData,
  locale,
  modalField,
  modalLabel,
  modalShell,
  nativeOptionStyle,
  nativeSelectThemeStyle,
  onClose,
  onSubmit,
  setFormData,
  t,
  userDepartmentId,
  userDepartmentName,
}: NewTicketModalProps) {
  const [submitted, setSubmitted] = React.useState(false);
  const dialogRef = React.useRef<HTMLDivElement>(null);
  const titleRef = React.useRef<HTMLInputElement>(null);
  const departmentRef = React.useRef<HTMLSelectElement>(null);
  const formRef = React.useRef<HTMLFormElement>(null);
  const requestClose = () => {
    if (!submitting) onClose();
  };
  useDialogFocus(true, dialogRef, requestClose);
  const isTr = locale.toLowerCase().startsWith('tr');
  const titleInvalid = submitted && !formData.title.trim();
  const departmentInvalid = submitted && !formData.toDepartment;

  React.useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitted(true);
    if (!formData.title.trim()) {
      titleRef.current?.focus();
      return;
    }
    if (!formData.toDepartment) {
      departmentRef.current?.focus();
      return;
    }
    onSubmit(event);
  };
  // Once the ticket exists, submitting again only uploads the files that are still missing.
  const submitLabel = createdTicketId
    ? translate(locale, 'supportWave3.retryUploads')
    : translate(locale, 'ui.newTicketModal.createRequest');
  const busyLabel = createdTicketId
    ? translate(locale, 'supportWave3.uploading')
    : translateFor(isTr, 'ui.newTicketModal.creating');
  const helperTextClass = 'support-secondary';
  const labelClass = `mb-2 block text-xs font-semibold ${modalLabel}`;

  return (
    <div
      role="presentation"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 backdrop-blur-md bg-slate-900/28 dark:bg-slate-950/82"
      onClick={event => {
        if (event.target === event.currentTarget) requestClose();
        else event.stopPropagation();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-support-ticket-title"
        className={`flex support-new-ticket-modal max-h-[min(92dvh,760px)] w-full max-w-2xl flex-col overflow-hidden rounded-lg ${modalShell}`}
        onKeyDown={event => {
          if (
            !event.nativeEvent.isComposing &&
            (event.ctrlKey || event.metaKey) &&
            event.key === 'Enter' &&
            !submitting
          ) {
            event.preventDefault();
            formRef.current?.requestSubmit();
          }
        }}
      >
        <div className="shrink-0 border-b px-5 py-3.5 border-tr-border bg-tr-surface">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id="new-support-ticket-title" className="text-lg font-semibold text-tr-text-primary">
                <ConfirmationNumberOutlinedIcon aria-hidden="true" className="mr-2 text-[20px] text-blue-500" />
                {t('supportTickets.modal.newTicket')}
              </h2>
              <p className="mt-1.5 text-sm text-tr-text-tertiary">
                {translate(locale, 'ui.newTicketModal.createNewServiceRequest')}
              </p>
            </div>
            <button
              onClick={requestClose}
              disabled={submitting}
              aria-label={t('supportTickets.modal.cancel')}
              className="flex h-9 w-9 items-center justify-center rounded-lg transition-colors text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300"
              type="button"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          noValidate
          aria-busy={submitting}
          className="flex min-h-0 flex-1 flex-col"
        >
          <fieldset
            disabled={submitting || Boolean(createdTicketId) || draftLocked}
            className="min-h-0 min-w-0 flex-1 space-y-4 overflow-y-auto px-5 py-4"
          >
            {draftLocked && !createdTicketId && (
              <p role="status" className="text-sm">
                {translate(locale, 'supportWave5.retrySameDraft')}
              </p>
            )}
            {error && (
              <p
                role="alert"
                className="rounded-md border border-rose-500/30 px-3 py-2 text-sm text-rose-600 dark:text-rose-300"
              >
                {error}
              </p>
            )}
            {createdTicketId ? (
              <p role="status" className="text-sm font-semibold">
                {translate(locale, 'supportWave3.ticketCreated')}: SUP-{createdTicketId}.{' '}
                {submitting ? translate(locale, 'supportWave3.uploading') : ''}
              </p>
            ) : null}
            <div>
              <label htmlFor="new-ticket-title" className={labelClass}>
                {t('supportWorkspace.requestSummary')} *
              </label>
              <input
                ref={titleRef}
                id="new-ticket-title"
                type="text"
                value={formData.title}
                onChange={e => setFormData({ ...formData, title: e.target.value })}
                className={`w-full rounded-lg px-3.5 py-2.5 text-sm font-semibold transition focus:outline-none ${modalField}`}
                required
                aria-invalid={titleInvalid}
                aria-describedby={titleInvalid ? 'new-ticket-title-error' : undefined}
              />
              {titleInvalid && (
                <p id="new-ticket-title-error" role="alert" className="support-field-error">
                  {translate(locale, 'supportUx.titleRequired')}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="new-ticket-description" className={labelClass}>
                {t('supportTickets.modal.description')}
              </label>
              <textarea
                id="new-ticket-description"
                value={formData.description}
                onChange={e => setFormData({ ...formData, description: e.target.value })}
                className={`min-h-[96px] w-full resize-y rounded-lg px-3.5 py-2.5 text-sm leading-6 transition focus:outline-none ${modalField}`}
                placeholder={t('supportTickets.modal.descriptionPlaceholder')}
                rows={4}
              />
            </div>

            <div>
              <label htmlFor="new-ticket-department" className={labelClass}>
                {t('supportTickets.modal.targetDepartment')} *
              </label>
              <div className="relative">
                <select
                  ref={departmentRef}
                  id="new-ticket-department"
                  value={formData.toDepartment}
                  onChange={e => setFormData({ ...formData, toDepartment: e.target.value })}
                  style={nativeSelectThemeStyle}
                  className={`w-full appearance-none rounded-lg px-3.5 py-2.5 pr-10 text-sm transition focus:outline-none ${modalField}`}
                  required
                  aria-invalid={departmentInvalid}
                  aria-describedby={departmentInvalid ? 'new-ticket-department-error' : undefined}
                >
                  <option style={nativeOptionStyle} value="">
                    {t('supportTickets.modal.selectDepartment')}
                  </option>
                  {availableDepartments.map(dept => (
                    <option style={nativeOptionStyle} key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
                <svg
                  className={`pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 ${helperTextClass}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </div>
              {departmentInvalid && (
                <p id="new-ticket-department-error" role="alert" className="support-field-error">
                  {translate(locale, 'supportUx.departmentRequired')}
                </p>
              )}
              <p className={`mt-2 text-xs ${helperTextClass}`}>{userDepartmentName || '-'}</p>
            </div>

            <div>
              <div>
                <label htmlFor="new-ticket-priority" className={labelClass}>
                  {t('supportTickets.modal.priority')}
                </label>
                <select
                  id="new-ticket-priority"
                  aria-describedby="new-ticket-priority-help"
                  value={formData.priority}
                  onChange={e =>
                    setFormData({ ...formData, priority: e.target.value as NewTicketFormState['priority'] })
                  }
                  style={nativeSelectThemeStyle}
                  className={`w-full appearance-none rounded-lg px-3.5 py-2.5 text-sm transition focus:outline-none ${modalField}`}
                >
                  <option style={nativeOptionStyle} value="low">
                    {t('supportTickets.priority.low')}
                  </option>
                  <option style={nativeOptionStyle} value="medium">
                    {t('supportTickets.priority.medium')}
                  </option>
                  <option style={nativeOptionStyle} value="high">
                    {t('supportTickets.priority.high')}
                  </option>
                  <option style={nativeOptionStyle} value="critical">
                    {t('supportTickets.priority.critical')}
                  </option>
                </select>
                <p id="new-ticket-priority-help" className={`mt-2 text-xs ${helperTextClass}`}>
                  {translate(locale, 'supportUx.priorityHelp')}
                </p>
              </div>
            </div>

            {onFilesSelected ? (
              <NewTicketAttachments
                attachments={attachments}
                maxFileMb={maxFileMb}
                removable={!createdTicketId}
                locale={locale}
                labelClassName={labelClass}
                labelTone={modalLabel}
                onSelect={onFilesSelected}
                onRemove={onRemoveAttachment}
                t={t}
              />
            ) : null}
            {!userDepartmentId && (
              <div className="rounded-lg border px-4 py-3 text-sm border-red-200 bg-red-50 text-red-700 dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-300">
                {t('supportTickets.modal.noDepartment')} - {t('supportTickets.modal.noDepartmentMessage')}
              </div>
            )}
          </fieldset>

          <div className="shrink-0 border-t px-5 py-3 border-tr-border bg-tr-surface">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className={`text-xs ${helperTextClass}`}>
                {translate(locale, 'ui.newTicketModal.requiredFieldsTitleTarget')}
              </p>
              <div className="flex flex-wrap gap-2">
                {createdTicketId && onOpenCreatedTicket ? (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={onOpenCreatedTicket}
                    className="rounded-lg border px-3 py-2 text-sm"
                  >
                    {translate(locale, 'supportWave3.openCreated')}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={submitting}
                  className="rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors border border-tr-border bg-tr-surface text-tr-text-secondary hover:bg-tr-surface-hover"
                >
                  {t('supportTickets.modal.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={!userDepartmentId || submitting}
                  className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {submitting ? busyLabel : submitLabel}
                </button>
              </div>
            </div>
          </div>
        </form>
        <DialogNotificationRegion />
      </div>
    </div>
  );
}
