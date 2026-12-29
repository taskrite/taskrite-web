import clsx from 'clsx';
import { EnterpriseModal, EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { EditUserForm } from '../hooks/useUserForms';
import { useUserManagementText } from '../hooks/useUserManagementText';
import {
  UserDialogAside,
  UserDialogFooter,
  UserDialogHeader,
  UserDialogSection,
  UserTextField,
} from './UserDialogParts';

export function EditUserDialog({ editUser }: { editUser: EditUserForm }) {
  const { theme } = useTheme();
  const label = useUserManagementText();
  const workspace = getWorkspaceStyles(theme);
  const { user, saving, close, change, submit } = editUser;
  if (!user) return null;
  return (
    <EnterpriseModal theme={theme} open onClose={() => !saving && close()} className="max-w-3xl">
      <div className={clsx('max-h-[88vh] overflow-hidden rounded-[inherit]', workspace.modal)}>
        <UserDialogHeader>
          <div className="flex min-w-0 items-center gap-4">
            <UserAvatar
              displayName={`${user.name} ${user.surname}`.trim() || user.username}
              username={user.username}
              profileImageUrl={user.avatarUrl ?? user.profileImageUrl ?? null}
              size="lg"
              roundedClassName="rounded-lg"
              isDark={theme === 'dark'}
              className="h-14 w-14"
            />
            <div className="min-w-0">
              <p className={clsx('text-lg font-semibold', workspace.textPrimary)}>{label('editUser')}</p>
              <p className={clsx('mt-1 text-sm', workspace.textSecondary)}>{label('usernamePasswordCannotChanged')}</p>
            </div>
          </div>
        </UserDialogHeader>
        <div className="grid max-h-[calc(88vh-138px)] overflow-y-auto lg:grid-cols-[260px_minmax(0,1fr)]">
          <UserDialogAside>
            <div className={clsx('rounded-xl border p-4', workspace.surfaceMuted, workspace.border)}>
              <p className={clsx('text-[11px] font-semibold uppercase tracking-[0.18em]', workspace.textMuted)}>
                {label('accessPolicy')}
              </p>
              <p className={clsx('mt-3 text-sm leading-6', workspace.textSecondary)}>
                {label('usernameSystemIdentityCannot')}
              </p>
              <div className="mt-4">
                <EnterpriseStatusBadge theme={theme} tone="neutral">
                  ID: {user.id}
                </EnterpriseStatusBadge>
              </div>
            </div>
          </UserDialogAside>
          <div className="space-y-5 p-5">
            <UserDialogSection title={label('identity')}>
              <UserTextField label={label('username')} value={user.username} disabled />
              <UserTextField label={label('email')} required value={user.mail} onChange={mail => change({ mail })} />
              <UserTextField label={label('name')} required value={user.name} onChange={name => change({ name })} />
              <UserTextField
                label={label('surname')}
                required
                value={user.surname}
                onChange={surname => change({ surname })}
              />
            </UserDialogSection>
          </div>
        </div>
        <UserDialogFooter
          submitLabel={label(saving ? 'saving' : 'saveChanges')}
          saving={saving}
          onCancel={close}
          onSubmit={() => void submit()}
        />
      </div>
    </EnterpriseModal>
  );
}
