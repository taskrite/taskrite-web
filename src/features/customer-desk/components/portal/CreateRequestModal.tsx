import React from 'react';
import clsx from 'clsx';
import { DialogTitle } from '@headlessui/react';
import CloseRoundedIcon from '@/components/icons/material/CloseRounded';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useAttachmentUploads } from '../../hooks/useAttachmentUploads';
import {
  CUSTOMER_TICKET_LIMITS,
  CUSTOMER_TICKET_PRIORITIES,
  type CustomerTicketAttachment,
  type CustomerTicketAttachmentPolicy,
  type CustomerTicketPriority,
  type Theme,
} from '../../types';
import { AttachmentTray } from '../attachments';
import { FieldError, FieldLabel, inputClass } from '../DeskPrimitives';
import { portalText } from '../../utils/deskModel';

const MIN_DESCRIPTION = 10;

export interface NewPortalRequest {
  subject: string;
  description: string;
  priority: CustomerTicketPriority;
  attachmentKeys: string[];
}

interface RequestErrors {
  subject?: string;
  description?: string;
}

/** Form for a new support request. */
export function CreateRequestModal({
  theme,
  locale,
  open,
  onClose,
  onCreate,
  onError,
  attachmentPolicy,
  uploadFile,
  removeFile,
}: {
  theme: Theme;
  locale: string;
  open: boolean;
  onClose: () => void;
  onCreate: (request: NewPortalRequest) => Promise<void>;
  onError: (error: unknown) => void;
  attachmentPolicy: CustomerTicketAttachmentPolicy | null;
  uploadFile: (file: File) => Promise<CustomerTicketAttachment>;
  removeFile: (key: string) => Promise<void>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => portalText(locale, key, params);
  const [subject, setSubject] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [priority, setPriority] = React.useState<CustomerTicketPriority>('medium');
  const [errors, setErrors] = React.useState<RequestErrors>({});
  const [busy, setBusy] = React.useState(false);
  const [round, setRound] = React.useState(0);
  const files = useAttachmentUploads({
    locale,
    policy: attachmentPolicy,
    scopeKey: `create-${round}`,
    upload: uploadFile,
    remove: removeFile,
  });

  React.useEffect(() => {
    if (!open) {
      setRound(value => value + 1);
      return;
    }
    setSubject('');
    setDescription('');
    setPriority('medium');
    setErrors({});
    setBusy(false);
  }, [open]);

  const validate = (): RequestErrors => {
    const next: RequestErrors = {};
    if (!subject.trim()) next.subject = t('required');
    else if (subject.trim().length > CUSTOMER_TICKET_LIMITS.subject)
      next.subject = t('tooLong', { max: CUSTOMER_TICKET_LIMITS.subject });
    if (!description.trim()) next.description = t('required');
    else if (description.trim().length < MIN_DESCRIPTION)
      next.description = t('descriptionShort', { min: MIN_DESCRIPTION });
    else if (description.trim().length > CUSTOMER_TICKET_LIMITS.body)
      next.description = t('tooLong', { max: CUSTOMER_TICKET_LIMITS.body });
    return next;
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const next = validate();
    setErrors(next);
    if (next.subject || next.description) {
      document.getElementById(next.subject ? 'portal-subject' : 'portal-description')?.focus();
      return;
    }
    if (files.uploading) return;
    setBusy(true);
    try {
      await onCreate({
        subject: subject.trim(),
        description: description.trim(),
        priority,
        attachmentKeys: files.readyKeys,
      });
      files.commit();
      onClose();
    } catch (error) {
      onError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <EnterpriseModal
      theme={theme}
      open={open}
      onClose={busy ? () => undefined : onClose}
      ariaLabel={t('createTitle')}
      busy={busy}
      className="max-w-2xl"
    >
      <form onSubmit={submit} noValidate>
        <div className={clsx('flex items-start justify-between gap-4 border-b px-6 py-4', workspace.border)}>
          <div>
            <DialogTitle className={clsx('text-lg font-semibold', workspace.textPrimary)}>
              {t('createTitle')}
            </DialogTitle>
            <p className={clsx('mt-1 text-[13px]', workspace.textSecondary)}>{t('createHint')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label={t('cancel')}
            className={clsx('inline-flex h-8 w-8 items-center justify-center rounded-lg', workspace.buttonGhost)}
          >
            <CloseRoundedIcon sx={{ fontSize: 18 }} />
          </button>
        </div>
        <div className="space-y-5 px-6 py-5">
          <div>
            <FieldLabel
              theme={theme}
              htmlFor="portal-subject"
              hint={t('charCount', { count: subject.length, max: CUSTOMER_TICKET_LIMITS.subject })}
            >
              {t('subject')}
            </FieldLabel>
            <input
              id="portal-subject"
              value={subject}
              onChange={event => {
                setSubject(event.target.value);
                if (errors.subject) setErrors(c => ({ ...c, subject: undefined }));
              }}
              placeholder={t('subjectPlaceholder')}
              aria-invalid={Boolean(errors.subject) || undefined}
              aria-describedby={errors.subject ? 'portal-subject-error' : undefined}
              className={inputClass(theme, Boolean(errors.subject))}
            />
            <FieldError id="portal-subject-error" message={errors.subject} />
          </div>
          <div>
            <FieldLabel
              theme={theme}
              htmlFor="portal-description"
              hint={t('charCount', { count: description.length, max: CUSTOMER_TICKET_LIMITS.body })}
            >
              {t('description')}
            </FieldLabel>
            <textarea
              id="portal-description"
              rows={6}
              value={description}
              onChange={event => {
                setDescription(event.target.value);
                if (errors.description) setErrors(c => ({ ...c, description: undefined }));
              }}
              placeholder={t('descriptionPlaceholder')}
              aria-invalid={Boolean(errors.description) || undefined}
              aria-describedby={errors.description ? 'portal-description-error' : undefined}
              className={inputClass(theme, Boolean(errors.description))}
            />
            <FieldError id="portal-description-error" message={errors.description} />
          </div>
          <fieldset>
            <legend className={clsx('mb-2 text-[13px] font-semibold', workspace.textLabel)}>{t('priority')}</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {CUSTOMER_TICKET_PRIORITIES.map(option => {
                const checked = priority === option;
                return (
                  <label
                    key={option}
                    className={clsx(
                      'flex cursor-pointer items-start gap-3 rounded-xl border px-3.5 py-3 transition-colors',
                      checked
                        ? theme === 'dark'
                          ? 'border-blue-500/60 bg-blue-500/10'
                          : 'border-blue-500 bg-blue-50/70'
                        : clsx(workspace.border, workspace.hover),
                    )}
                  >
                    <input
                      type="radio"
                      name="portal-priority"
                      value={option}
                      checked={checked}
                      onChange={() => setPriority(option)}
                      className="mt-0.5 h-4 w-4 text-blue-600"
                    />
                    <span className="min-w-0">
                      <span className={clsx('block text-[13px] font-semibold', workspace.textPrimary)}>
                        {t(`priority_${option}`)}
                      </span>
                      <span className={clsx('block text-xs', workspace.textSecondary)}>
                        {t(`priority_${option}_hint`)}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>
          <AttachmentTray
            theme={theme}
            locale={locale}
            policy={attachmentPolicy}
            controller={files}
            disabled={busy}
            inputId="portal-create-files"
          />
        </div>
        <div className={clsx('flex justify-end gap-2 border-t px-6 py-4', workspace.border)}>
          <EnterpriseButton theme={theme} onClick={onClose} disabled={busy}>
            {t('cancel')}
          </EnterpriseButton>
          <EnterpriseButton theme={theme} type="submit" variant="primary" busy={busy}>
            {t('create')}
          </EnterpriseButton>
        </div>
      </form>
    </EnterpriseModal>
  );
}
