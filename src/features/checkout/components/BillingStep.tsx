import clsx from 'clsx';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { WorkspaceButton } from '@/components/ui/WorkspaceUI';
import { useAppDialog } from '@/context/AppDialogContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { BillingProfile, EntityId } from '../types';
import { billingRecipientName } from '../utils/billingProfileForm';
import { optionBorderClass, optionClass, type ThemeMode } from '../utils/checkoutStyles';
import type { CheckoutText } from '../utils/checkoutText';
import { DocumentIcon } from './CheckoutIcons';
import { EmptyPanel, SectionTitle } from './CheckoutPrimitives';

export function BillingStep({
  theme,
  text,
  profiles,
  selectedProfileId,
  isSaving,
  onSelect,
  onCreate,
  onEdit,
  onDelete,
  onDefault,
}: {
  theme: ThemeMode;
  text: CheckoutText;
  profiles: BillingProfile[];
  selectedProfileId: EntityId | null;
  isSaving: boolean;
  onSelect: (id: EntityId) => void;
  onCreate: () => void;
  onEdit: (profile: BillingProfile) => void;
  onDelete: (id: EntityId) => Promise<void>;
  onDefault: (id: EntityId) => Promise<void>;
}) {
  const workspace = getWorkspaceStyles(theme);
  const appDialog = useAppDialog(() => selectedProfileId);

  const confirmDelete = (id: EntityId) =>
    appDialog.guard(async () => {
      if (await appDialog.confirm({ description: text.deleteConfirm, variant: 'danger' })) await onDelete(id);
    }, undefined);

  return (
    <div className="p-5 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <SectionTitle theme={theme} title={text.billingProfiles} description={text.billingProfilesDescription} />
        <WorkspaceButton theme={theme} variant="primary" onClick={onCreate}>
          {text.newProfile}
        </WorkspaceButton>
      </div>
      {profiles.length === 0 ? (
        <EmptyPanel
          theme={theme}
          icon={<DocumentIcon className="h-5 w-5" />}
          title={text.noProfiles}
          description={text.noProfilesDescription}
          action={
            <WorkspaceButton theme={theme} variant="primary" onClick={onCreate}>
              {text.createProfile}
            </WorkspaceButton>
          }
        />
      ) : (
        <div className="mt-5 grid gap-3 lg:grid-cols-2">
          {profiles.map(profile => {
            const selected = profile.id === selectedProfileId;
            return (
              <article
                key={profile.id}
                className={clsx(
                  'rounded-lg border p-4 transition',
                  optionBorderClass(theme, selected),
                  optionClass(theme),
                )}
              >
                <button
                  type="button"
                  onClick={() => profile.id != null && onSelect(profile.id)}
                  className="w-full text-left"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className={clsx('truncate text-sm font-semibold', workspace.textPrimary)}>
                        {profile.profileName || billingRecipientName(profile, text)}
                      </h3>
                      <p className={clsx('mt-1 text-xs', workspace.textSecondary)}>
                        {billingRecipientName(profile, text)}
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      {profile.isDefault ? (
                        <EnterpriseStatusBadge theme={theme} tone="success">
                          {text.default}
                        </EnterpriseStatusBadge>
                      ) : null}
                      {selected ? (
                        <EnterpriseStatusBadge theme={theme} tone="info">
                          {text.selected}
                        </EnterpriseStatusBadge>
                      ) : null}
                    </div>
                  </div>
                  <div className={clsx('mt-3 text-xs leading-5', workspace.textSecondary)}>
                    <div>{profile.billingType === 'business' ? text.business : text.individual}</div>
                    <div>
                      {text.taxId}:{' '}
                      {profile.taxNumberMasked || (profile.taxNumberLast4 ? `******${profile.taxNumberLast4}` : '-')}
                    </div>
                    <div>{[profile.district, profile.city, profile.countryCode].filter(Boolean).join(', ') || '-'}</div>
                  </div>
                </button>
                <div className="mt-4 flex flex-wrap gap-2">
                  <WorkspaceButton theme={theme} variant="secondary" size="small" onClick={() => onEdit(profile)}>
                    {text.edit}
                  </WorkspaceButton>
                  {!profile.isDefault && profile.id != null ? (
                    <WorkspaceButton
                      theme={theme}
                      variant="secondary"
                      size="small"
                      disabled={isSaving}
                      onClick={() => void onDefault(profile.id!)}
                    >
                      {text.makeDefault}
                    </WorkspaceButton>
                  ) : null}
                  {profile.id != null ? (
                    <WorkspaceButton
                      theme={theme}
                      variant="danger"
                      size="small"
                      disabled={isSaving}
                      onClick={() => confirmDelete(profile.id!)}
                    >
                      {text.delete}
                    </WorkspaceButton>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
