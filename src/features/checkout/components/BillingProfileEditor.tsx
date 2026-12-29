import React from 'react';
import clsx from 'clsx';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { BillingProfile, BillingProfilePayload, EntityId, TaxNumberType } from '../types';
import {
  createBillingProfileForm,
  toBillingProfilePayload,
  withBillingType,
  withBusinessEntityType,
} from '../utils/billingProfileForm';
import { optionBorderClass, optionClass, type ThemeMode } from '../utils/checkoutStyles';
import type { CheckoutText } from '../utils/checkoutText';
import { maskTaxNumber, validateBillingProfile, type BillingProfileErrors } from '../utils/validation';

type EditableTextField = Exclude<
  keyof BillingProfilePayload,
  'billingType' | 'businessEntityType' | 'taxNumberType' | 'taxNumberMasked' | 'replaceTaxNumber' | 'isDefault'
>;

export function BillingProfileEditor({
  theme,
  text,
  profile,
  isSaving,
  onClose,
  onSave,
}: {
  theme: ThemeMode;
  text: CheckoutText;
  profile: BillingProfile | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: BillingProfilePayload, id?: EntityId) => Promise<void>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const [form, setForm] = React.useState<BillingProfilePayload>(() => createBillingProfileForm(profile));
  const [errors, setErrors] = React.useState<BillingProfileErrors>({});
  const isBusiness = form.billingType === 'business';
  const isLegalEntity = isBusiness && form.businessEntityType === 'legal_entity';
  const isTaxNumberRequired = isLegalEntity && !form.taxNumberMasked;
  const update = <K extends keyof BillingProfilePayload>(key: K, value: BillingProfilePayload[K]) =>
    setForm(current => ({ ...current, [key]: value }));
  const textInput = (key: EditableTextField) => ({
    theme,
    value: form[key] || '',
    error: errors[key],
    onChange: (value: string) => update(key, value),
  });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const validation = validateBillingProfile(form, {
      required: text.required,
      invalidTckn: text.invalidTckn,
      invalidVkn: text.invalidVkn,
      email: text.invalidEmail,
    });
    setErrors(validation);
    if (Object.keys(validation).length > 0) return;
    await onSave(toBillingProfilePayload(form), profile?.id);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <form
        onSubmit={submit}
        className={clsx('max-h-[92vh] w-full max-w-3xl overflow-hidden rounded-xl border', workspace.modal)}
      >
        <div className={clsx('flex items-start justify-between gap-4 border-b px-5 py-4', workspace.border)}>
          <div>
            <h2 className={clsx('text-base font-semibold', workspace.textPrimary)}>
              {profile ? text.editProfile : text.createProfile}
            </h2>
            <p className={clsx('mt-1 text-sm', workspace.textSecondary)}>{text.profileSecurityHint}</p>
          </div>
          <WorkspaceButton theme={theme} variant="ghost" type="button" onClick={onClose}>
            x
          </WorkspaceButton>
        </div>
        <div className="max-h-[68vh] space-y-5 overflow-y-auto p-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <ChoiceButton
              theme={theme}
              active={form.billingType === 'individual'}
              title={text.individual}
              description={text.individualDescription}
              onClick={() => setForm(current => withBillingType(current, 'individual'))}
            />
            <ChoiceButton
              theme={theme}
              active={form.billingType === 'business'}
              title={text.business}
              description={text.businessDescription}
              onClick={() => setForm(current => withBillingType(current, 'business'))}
            />
          </div>
          {isBusiness ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <ChoiceButton
                theme={theme}
                active={form.businessEntityType === 'real_person'}
                title={text.realPersonBusiness}
                description={text.realPersonDescription}
                onClick={() => setForm(current => withBusinessEntityType(current, 'real_person'))}
              />
              <ChoiceButton
                theme={theme}
                active={form.businessEntityType === 'legal_entity'}
                title={text.legalEntity}
                description={text.legalEntityDescription}
                onClick={() => setForm(current => withBusinessEntityType(current, 'legal_entity'))}
              />
            </div>
          ) : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField {...textInput('profileName')} label={text.profileName} required />
            <TextField {...textInput('email')} label={text.email} required />
            {!isLegalEntity ? <TextField {...textInput('firstName')} label={text.firstName} required /> : null}
            {!isLegalEntity ? <TextField {...textInput('lastName')} label={text.lastName} required /> : null}
            {isBusiness ? (
              <TextField
                {...textInput('companyName')}
                label={isLegalEntity ? text.companyName : text.tradeName}
                required
              />
            ) : null}
            {isBusiness ? <TextField {...textInput('taxOffice')} label={text.taxOffice} /> : null}
            <FieldShell theme={theme} label={text.taxNumberType}>
              <select
                value={form.taxNumberType || 'tckn'}
                onChange={event => update('taxNumberType', event.target.value as TaxNumberType)}
                className={inputClass(theme)}
              >
                <option value="tckn">TCKN</option>
                <option value="vkn">VKN</option>
              </select>
            </FieldShell>
            <TextField
              {...textInput('taxNumber')}
              label={
                profile?.taxNumberMasked
                  ? `${text.replaceTaxNumber} (${maskTaxNumber(profile.taxNumberMasked)})`
                  : text.taxNumber
              }
              inputMode="numeric"
              required={isTaxNumberRequired}
            />
            <TextField {...textInput('phone')} label={text.phone} />
            <TextField
              {...textInput('countryCode')}
              label={text.country}
              required
              onChange={value => update('countryCode', value.toUpperCase())}
            />
            <TextField {...textInput('city')} label={text.city} required />
            <TextField {...textInput('district')} label={text.district} />
            <TextField {...textInput('addressLine1')} label={text.address} required className="sm:col-span-2" />
            <TextField {...textInput('addressLine2')} label={text.address2} />
            <TextField {...textInput('postalCode')} label={text.postalCode} />
          </div>
        </div>
        <div
          className={clsx(
            'flex flex-col-reverse gap-2 border-t px-5 py-4 sm:flex-row sm:justify-end',
            workspace.border,
          )}
        >
          <WorkspaceButton theme={theme} variant="secondary" type="button" onClick={onClose}>
            {text.cancel}
          </WorkspaceButton>
          <WorkspaceButton theme={theme} variant="primary" type="submit" disabled={isSaving}>
            {isSaving ? text.saving : text.saveProfile}
          </WorkspaceButton>
        </div>
      </form>
    </div>
  );
}

function ChoiceButton({
  theme,
  active,
  title,
  description,
  onClick,
}: {
  theme: ThemeMode;
  active: boolean;
  title: string;
  description: string;
  onClick: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        'rounded-lg border p-4 text-left transition',
        optionBorderClass(theme, active),
        optionClass(theme),
      )}
    >
      <div className={clsx('text-sm font-semibold', workspace.textPrimary)}>{title}</div>
      <div className={clsx('mt-1 text-xs leading-5', workspace.textSecondary)}>{description}</div>
    </button>
  );
}

function TextField({
  theme,
  label,
  value,
  error,
  onChange,
  className,
  inputMode,
  required = false,
}: {
  theme: ThemeMode;
  label: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
  className?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>['inputMode'];
  required?: boolean;
}) {
  return (
    <FieldShell theme={theme} label={label} error={error} className={className} required={required}>
      <input
        value={value}
        inputMode={inputMode}
        required={required}
        aria-required={required}
        onChange={event => onChange(event.target.value)}
        className={inputClass(theme, Boolean(error))}
      />
    </FieldShell>
  );
}

function FieldShell({
  theme,
  label,
  error,
  children,
  className,
  required = false,
}: {
  theme: ThemeMode;
  label: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
  required?: boolean;
}) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <label className={clsx('block min-w-0', className)}>
      <span className={clsx('mb-1.5 block text-xs font-semibold', workspace.textSecondary)}>
        {label}
        {required ? (
          <span className="ml-1 text-rose-600" aria-hidden="true">
            *
          </span>
        ) : null}
      </span>
      {children}
      {error ? <span className="mt-1.5 block text-xs font-medium text-rose-600">{error}</span> : null}
    </label>
  );
}

function inputClass(theme: ThemeMode, error = false) {
  const workspace = getWorkspaceStyles(theme);
  return clsx(
    'h-10 w-full rounded-md border px-3 text-sm outline-none transition focus:ring-2 focus:ring-blue-500/15',
    workspace.input,
    error && 'border-rose-400',
  );
}
