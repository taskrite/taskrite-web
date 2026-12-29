import React from 'react';
import { EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { AvailabilitySelector } from '@/features/group-chat/components/presence/AvailabilitySelector';
import type { ProfileIdentity } from '../hooks/useProfileIdentity';
import { useProfileText } from '../hooks/useProfileText';
import type { ThemeMode } from './ProfileSection';

export function ProfileIdentityPanel({
  theme,
  identity,
  isActive,
  avatar,
  tabs,
}: {
  theme: ThemeMode;
  identity: ProfileIdentity;
  isActive: boolean;
  avatar: React.ReactNode;
  tabs: React.ReactNode;
}) {
  const { locale } = useI18n();
  const label = useProfileText();
  const workspace = getWorkspaceStyles(theme);
  const unavailable = label('notAvailable');
  const facts: Array<[string, string]> = [
    [label('workspace'), identity.workspaceName ?? unavailable],
    [label('product'), identity.productName ?? unavailable],
    [label('department'), identity.department],
    [label('workspaceRole'), identity.workspaceRole],
  ];
  return (
    <section
      className={`profile-identity-panel mt-4 rounded-xl border ${workspace.surface}`}
      aria-label={label('personalInformation')}
    >
      <div className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
          {avatar}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className={`break-words text-xl font-semibold tracking-normal ${workspace.textPrimary}`}>
                {identity.displayName}
              </h2>
              {isActive && (
                <EnterpriseStatusBadge theme={theme} tone="success" dot>
                  {label('active')}
                </EnterpriseStatusBadge>
              )}
            </div>
            <div className={`mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm ${workspace.textSecondary}`}>
              <span className="profile-wrap">@{identity.username}</span>
            </div>
            <div className="profile-scope-summary mt-3">
              {facts.map(([name, value]) => (
                <span key={name}>
                  <small>{name}</small>
                  <strong>{value}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
        <AvailabilitySelector locale={locale} />
      </div>
      {tabs}
    </section>
  );
}
