import React from 'react';
import { translate } from '@/i18n';
import { useI18n } from '@/context/LanguageContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ProfileIdentity } from '../hooks/useProfileIdentity';
import { useProfileText } from '../hooks/useProfileText';
import { taskProgress, type ProfileSnapshot } from '../utils/profileSnapshot';
import { InfoList, Section, smallButton, type ThemeMode } from './ProfileSection';

export function OverviewTab({
  theme,
  profile,
  identity,
  onEdit,
}: {
  theme: ThemeMode;
  profile: ProfileSnapshot;
  identity: ProfileIdentity;
  onEdit: () => void;
}) {
  const { locale } = useI18n();
  const label = useProfileText();
  const { openTasks, completionRate } = taskProgress(profile);
  const productName = identity.productName ?? label('notSpecified');
  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-5">
        <Section
          theme={theme}
          title={label('about')}
          action={
            !profile.description ? (
              <button type="button" onClick={onEdit} className={smallButton(theme)}>
                {label('addBio')}
              </button>
            ) : null
          }
        >
          {profile.description ? (
            <p className={`whitespace-pre-wrap text-sm leading-7 ${getWorkspaceStyles(theme).textSecondary}`}>
              {profile.description}
            </p>
          ) : (
            <EmptyState theme={theme} title={label('noBioYet')} description={label('brieflyDescribeRoleArea')} />
          )}
        </Section>
        <Section theme={theme} title={label('personalInformation')}>
          <p className="mb-3 text-xs">
            {locale === 'tr'
              ? 'Ad, soyad ve biyografi düzenlenebilir. Diğer alanlar hesap kayıtlarından gelir.'
              : 'You can edit your name and bio. The other fields come from your account records.'}
          </p>
          <InfoList
            theme={theme}
            items={[
              [label('fullName'), identity.displayName],
              [label('email'), identity.email],
              [label('phone'), identity.phone],
              [label('location'), identity.location],
              [label('username'), `@${identity.username}`],
            ]}
          />
        </Section>
      </div>
      <div className="space-y-5">
        <Section theme={theme} title={label('organization')}>
          <InfoList
            theme={theme}
            items={[
              [label('workspace'), identity.workspaceName ?? label('notSpecified')],
              [label('workspaceRole'), identity.workspaceRole],
              [label('product'), productName],
              [label('department'), identity.department],
              [label('productRole'), identity.productRole],
              [label('accountType'), identity.accountRole],
              [label('memberSince'), identity.joinDate],
            ]}
          />
        </Section>
        <Section
          theme={theme}
          title={label('workspaceSummary')}
          subtitle={translate(locale, 'profileSummary.subtitle', { product: productName })}
        >
          <div className="profile-metrics">
            <StatBlock theme={theme} label={label('assignedTasks')} value={profile.totalTasks ?? '—'} />
            <StatBlock theme={theme} label={label('openTasks')} value={openTasks ?? '—'} />
            <StatBlock theme={theme} label={label('completed')} value={profile.completedTasks ?? '—'} />
            <StatBlock
              theme={theme}
              label={label('completionRate')}
              value={completionRate == null ? '—' : `${completionRate}%`}
            />
            <StatBlock
              theme={theme}
              label={label('hoursMonth')}
              value={profile.hoursLogged == null ? '—' : formatNumber(profile.hoursLogged)}
            />
            <StatBlock theme={theme} label={label('resolvedTickets')} value={profile.resolvedTickets ?? '—'} />
          </div>
        </Section>
      </div>
    </div>
  );
}

function EmptyState({ theme, title, description }: { theme: ThemeMode; title: string; description: string }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`rounded-lg border px-4 py-5 ${workspace.surfaceSoft}`}>
      <div className={`text-sm font-semibold ${workspace.textPrimary}`}>{title}</div>
      <div className={`mt-1.5 text-sm leading-6 ${workspace.textSecondary}`}>{description}</div>
    </div>
  );
}

function StatBlock({ theme, label, value }: { theme: ThemeMode; label: string; value: React.ReactNode }) {
  const workspace = getWorkspaceStyles(theme);
  return (
    <div className={`rounded-lg border p-3 ${workspace.surfaceSoft}`}>
      <div className={`text-xs ${workspace.textMuted}`}>{label}</div>
      <div className={`mt-2 text-xl font-semibold ${workspace.textPrimary}`}>{value}</div>
    </div>
  );
}

function formatNumber(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
