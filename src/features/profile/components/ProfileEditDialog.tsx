import React from 'react';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { EnterpriseButton } from '@/components/ui/EnterpriseButton';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { useProfileText } from '../hooks/useProfileText';
import type { ProfileDraft, ProfileSnapshot } from '../utils/profileSnapshot';
import { CloseIcon } from './ProfileIcons';
import { InfoList, smallButton, type ThemeMode } from './ProfileSection';

export function ProfileEditDialog({
  theme,
  open,
  draft,
  profile,
  isSaving,
  saveDisabled,
  error,
  onDraftChange,
  onClose,
  onSave,
}: {
  theme: ThemeMode;
  open: boolean;
  draft: ProfileDraft;
  profile: ProfileSnapshot;
  isSaving: boolean;
  saveDisabled: boolean;
  error: string;
  onDraftChange: React.Dispatch<React.SetStateAction<ProfileDraft>>;
  onClose: () => void;
  onSave: () => void;
}) {
  const label = useProfileText();
  const workspace = getWorkspaceStyles(theme);
  const inputClass = `w-full rounded-lg border px-3.5 py-2.5 text-sm outline-none transition ${workspace.input}`;

  return (
    <EnterpriseModal
      open={open}
      onClose={onClose}
      busy={isSaving}
      theme={theme}
      ariaLabel={label('editProfile2')}
      className="profile-dialog max-w-lg"
    >
      <form
        onSubmit={event => {
          event.preventDefault();
          if (!saveDisabled && !isSaving) onSave();
        }}
      >
        <header
          className={`sticky top-0 z-10 flex items-center justify-between border-b px-5 py-4 ${workspace.border} ${workspace.pageAltBg}`}
        >
          <div>
            <h2 id="profile-edit-title" className={`text-lg font-semibold ${workspace.textPrimary}`}>
              {label('editProfile2')}
            </h2>
            <p className={`mt-1 text-xs ${workspace.textSecondary}`}>{label('roleDepartmentAccountType')}</p>
          </div>
          <button
            disabled={isSaving}
            type="button"
            onClick={onClose}
            className={`rounded-md p-2 transition ${workspace.buttonGhost}`}
            aria-label={label('close')}
          >
            <CloseIcon />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <div className="space-y-4">
            <Field label={label('firstName')} theme={theme}>
              <input
                required
                aria-invalid={!draft.name.trim()}
                aria-describedby={!draft.name.trim() ? 'profile-first-error' : undefined}
                disabled={isSaving}
                value={draft.name}
                onChange={event => onDraftChange(current => ({ ...current, name: event.target.value }))}
                className={inputClass}
                autoComplete="given-name"
              />
              {!draft.name.trim() && (
                <span id="profile-first-error" className="profile-field-error">
                  {label('firstLastNameRequired')}
                </span>
              )}
            </Field>
            <Field label={label('lastName')} theme={theme}>
              <input
                required
                aria-invalid={!draft.surName.trim()}
                aria-describedby={!draft.surName.trim() ? 'profile-last-error' : undefined}
                disabled={isSaving}
                value={draft.surName}
                onChange={event => onDraftChange(current => ({ ...current, surName: event.target.value }))}
                className={inputClass}
                autoComplete="family-name"
              />
              {!draft.surName.trim() && (
                <span id="profile-last-error" className="profile-field-error">
                  {label('firstLastNameRequired')}
                </span>
              )}
            </Field>
            <Field label={label('about')} theme={theme}>
              <textarea
                disabled={isSaving}
                value={draft.description}
                onChange={event => onDraftChange(current => ({ ...current, description: event.target.value }))}
                rows={7}
                placeholder={label('enterShortSummaryProfile')}
                className={`${inputClass} resize-none`}
              />
            </Field>
          </div>
          <div className={`mt-6 rounded-lg border p-4 ${workspace.surfaceSoft}`}>
            <InfoList
              theme={theme}
              items={[
                [label('email'), profile.email || label('notAdded')],
                [label('phone'), profile.phone || label('notAdded')],
                [label('location'), profile.location || label('notAdded')],
                [label('role'), profile.role || label('notAdded')],
              ]}
            />
          </div>
        </div>
        {error && (
          <p role="alert" className="profile-field-error px-5 pb-3">
            {error}
          </p>
        )}
        <footer
          className={`sticky bottom-0 profile-actions justify-end border-t px-5 py-4 ${workspace.border} ${workspace.pageAltBg}`}
        >
          <button type="button" onClick={onClose} disabled={isSaving} className={smallButton(theme)}>
            {label('cancel')}
          </button>
          <EnterpriseButton
            theme={theme}
            variant="primary"
            type="submit"
            disabled={saveDisabled || isSaving || !draft.name.trim() || !draft.surName.trim()}
          >
            {isSaving ? label('loading') : label('saveChanges')}
          </EnterpriseButton>
        </footer>
      </form>
    </EnterpriseModal>
  );
}

function Field({ label, theme, children }: { label: string; theme: ThemeMode; children: React.ReactNode }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <label className="block">
      <span className={`mb-2 block text-xs font-semibold ${workspace.textMuted}`}>{label}</span>
      {children}
    </label>
  );
}
