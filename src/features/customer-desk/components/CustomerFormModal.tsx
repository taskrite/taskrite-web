import React from 'react';
import clsx from 'clsx';
import CloseRoundedIcon from '@/components/icons/material/CloseRounded';
import CheckCircleOutlineRoundedIcon from '@/components/icons/material/CheckCircleOutlineRounded';
import ContentCopyRoundedIcon from '@/components/icons/material/ContentCopyRounded';
import { DialogTitle } from '@headlessui/react';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { CUSTOMER_TICKET_LIMITS, type CustomerFormPayload, type CustomerTicketCustomer, type Theme } from '../types';
import { deskText } from '../utils/deskModel';
import { FieldError, FieldLabel, IconButton, inputClass } from './DeskPrimitives';

export interface CustomerCreateResult {
  portalUrl: string;
  email: string;
  emailStatus: 'sent' | 'failed' | 'skipped';
}

type Errors = Partial<Record<keyof CustomerFormPayload, string>>;

const EMPTY: CustomerFormPayload = { companyName: '', contactName: '', contactEmail: '', contactPhone: '', notes: '' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function CustomerFormModal({
  theme,
  locale,
  open,
  customer,
  onClose,
  onCreate,
  onUpdate,
  onCopy,
}: {
  theme: Theme;
  locale: string;
  open: boolean;
  customer?: CustomerTicketCustomer | null;
  onClose: () => void;
  onCreate: (payload: CustomerFormPayload, sendEmail: boolean) => Promise<CustomerCreateResult | null>;
  onUpdate: (customerId: number, payload: CustomerFormPayload) => Promise<boolean>;
  onCopy: (value: string) => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const t = (key: string, params?: Record<string, string | number>) => deskText(locale, key, params);
  const editing = Boolean(customer);
  const [form, setForm] = React.useState<CustomerFormPayload>(EMPTY);
  const [errors, setErrors] = React.useState<Errors>({});
  const [sendEmail, setSendEmail] = React.useState(true);
  const [busy, setBusy] = React.useState(false);
  const [result, setResult] = React.useState<CustomerCreateResult | null>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(
      customer
        ? {
            companyName: customer.companyName,
            contactName: customer.contactName,
            contactEmail: customer.contactEmail,
            contactPhone: customer.contactPhone ?? '',
            notes: customer.notes ?? '',
          }
        : EMPTY,
    );
    setErrors({});
    setSendEmail(true);
    setResult(null);
    setBusy(false);
  }, [open, customer]);

  const validate = (value: CustomerFormPayload): Errors => {
    const next: Errors = {};
    const limit = (field: keyof CustomerFormPayload, max: number) => {
      if ((value[field] ?? '').trim().length > max) next[field] = t('tooLong', { max });
    };
    if (!value.companyName.trim()) next.companyName = t('required');
    if (!value.contactName.trim()) next.contactName = t('required');
    if (!value.contactEmail.trim()) next.contactEmail = t('required');
    else if (!EMAIL.test(value.contactEmail.trim())) next.contactEmail = t('invalidEmail');
    limit('companyName', CUSTOMER_TICKET_LIMITS.companyName);
    limit('contactName', CUSTOMER_TICKET_LIMITS.contactName);
    limit('contactEmail', CUSTOMER_TICKET_LIMITS.email);
    limit('contactPhone', CUSTOMER_TICKET_LIMITS.phone);
    limit('notes', CUSTOMER_TICKET_LIMITS.notes);
    return next;
  };

  const set =
    (field: keyof CustomerFormPayload) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const value = event.target.value;
      setForm(current => ({ ...current, [field]: value }));
      if (errors[field]) setErrors(current => ({ ...current, [field]: undefined }));
    };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      const first = Object.keys(nextErrors)[0];
      document.getElementById(`customer-${first}`)?.focus();
      return;
    }
    const payload: CustomerFormPayload = {
      companyName: form.companyName.trim(),
      contactName: form.contactName.trim(),
      contactEmail: form.contactEmail.trim(),
      contactPhone: form.contactPhone?.trim() || undefined,
      notes: form.notes?.trim() || undefined,
    };
    setBusy(true);
    try {
      if (customer) {
        if (await onUpdate(customer.id, payload)) onClose();
      } else {
        const created = await onCreate(payload, sendEmail);
        if (created) setResult(created);
      }
    } finally {
      setBusy(false);
    }
  };

  const field = (
    name: keyof CustomerFormPayload,
    label: string,
    options: { type?: string; optional?: boolean; autoComplete?: string; hint?: string } = {},
  ) => (
    <div>
      <FieldLabel theme={theme} htmlFor={`customer-${name}`} hint={options.optional ? t('optional') : undefined}>
        {label}
      </FieldLabel>
      <input
        id={`customer-${name}`}
        type={options.type ?? 'text'}
        value={form[name] ?? ''}
        onChange={set(name)}
        autoComplete={options.autoComplete ?? 'off'}
        aria-invalid={Boolean(errors[name]) || undefined}
        aria-describedby={errors[name] ? `customer-${name}-error` : undefined}
        className={inputClass(theme, Boolean(errors[name]))}
      />
      <FieldError id={`customer-${name}-error`} message={errors[name]} />
    </div>
  );

  const title = result ? t('customerCreatedTitle') : editing ? t('editCustomerTitle') : t('createCustomerTitle');

  return (
    <EnterpriseModal
      theme={theme}
      open={open}
      onClose={busy ? () => undefined : onClose}
      ariaLabel={title}
      busy={busy}
      className="max-w-xl"
    >
      <div className={clsx('flex items-start justify-between gap-4 border-b px-6 py-4', workspace.border)}>
        <div>
          <DialogTitle className={clsx('text-lg font-semibold', workspace.textPrimary)}>{title}</DialogTitle>
          {!result ? (
            <p className={clsx('mt-1 text-[13px]', workspace.textSecondary)}>
              {editing ? customer?.companyName : t('createCustomerHint')}
            </p>
          ) : null}
        </div>
        <IconButton theme={theme} label={t('close')} onClick={onClose} disabled={busy}>
          <CloseRoundedIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </div>

      {result ? (
        <div className="space-y-4 px-6 py-5">
          <div className="flex items-start gap-3">
            <CheckCircleOutlineRoundedIcon
              className="mt-0.5 text-emerald-600 dark:text-emerald-300"
              sx={{ fontSize: 22 }}
            />
            <p className={clsx('text-sm leading-6', workspace.textBodyMuted)}>
              {result.emailStatus === 'sent'
                ? t('customerCreatedEmailed', { email: result.email })
                : result.emailStatus === 'failed'
                  ? t('customerCreatedEmailFailed')
                  : t('customerCreatedNoEmail')}
            </p>
          </div>
          <div
            className={clsx(
              'flex items-center gap-2 rounded-lg border p-2 pl-3',
              workspace.border,
              theme === 'dark' ? 'bg-slate-950' : 'bg-slate-50',
            )}
          >
            <code className={clsx('min-w-0 flex-1 truncate text-xs', workspace.textPrimary)}>{result.portalUrl}</code>
            <EnterpriseButton theme={theme} size="compact" onClick={() => onCopy(result.portalUrl)}>
              <ContentCopyRoundedIcon sx={{ fontSize: 14 }} />
              {t('copyLink')}
            </EnterpriseButton>
          </div>
          <div className="flex justify-end">
            <EnterpriseButton theme={theme} variant="primary" onClick={onClose}>
              {t('done')}
            </EnterpriseButton>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <div className="space-y-4 px-6 py-5">
            {field('companyName', t('companyName'), { autoComplete: 'organization' })}
            <div className="grid gap-4 sm:grid-cols-2">
              {field('contactName', t('contactName'), { autoComplete: 'name' })}
              {field('contactEmail', t('contactEmail'), { type: 'email', autoComplete: 'email' })}
            </div>
            {field('contactPhone', t('contactPhone'), { type: 'tel', optional: true, autoComplete: 'tel' })}
            <div>
              <FieldLabel theme={theme} htmlFor="customer-notes" hint={t('optional')}>
                {t('customerNotes')}
              </FieldLabel>
              <textarea
                id="customer-notes"
                rows={3}
                value={form.notes ?? ''}
                onChange={set('notes')}
                aria-invalid={Boolean(errors.notes) || undefined}
                className={inputClass(theme, Boolean(errors.notes))}
              />
              {errors.notes ? (
                <FieldError message={errors.notes} />
              ) : (
                <p className={clsx('mt-1.5 text-[12px]', workspace.textMuted)}>{t('customerNotesHint')}</p>
              )}
            </div>
            {!editing ? (
              <label className={clsx('flex cursor-pointer items-center gap-2.5 text-[13px]', workspace.textLabel)}>
                <input
                  type="checkbox"
                  checked={sendEmail}
                  onChange={event => setSendEmail(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                {t('sendInviteEmail')}
              </label>
            ) : null}
          </div>
          <div className={clsx('flex justify-end gap-2 border-t px-6 py-4', workspace.border)}>
            <EnterpriseButton theme={theme} onClick={onClose} disabled={busy}>
              {t('cancel')}
            </EnterpriseButton>
            <EnterpriseButton theme={theme} type="submit" variant="primary" busy={busy}>
              {editing ? t('save') : t('createCustomer')}
            </EnterpriseButton>
          </div>
        </form>
      )}
    </EnterpriseModal>
  );
}
