import clsx from 'clsx';
import { EnterpriseModal, EnterpriseStatusBadge } from '@/components/layout/EnterpriseShell';
import UserAvatar from '@/components/ui/UserAvatar';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { CreateUserForm } from '../hooks/useUserForms';
import { useUserManagementText } from '../hooks/useUserManagementText';
import {
  UserDialogAside,
  UserDialogFooter,
  UserDialogHeader,
  UserDialogSection,
  UserField,
  UserTextField,
} from './UserDialogParts';

const IDENTITY_FIELDS = ['username', 'mail', 'name', 'surname'] as const;
const FIELD_LABEL_KEYS = { username: 'username', mail: 'email', name: 'name', surname: 'surname' } as const;

export function CreateUserDialog({ createUser }: { createUser: CreateUserForm }) {
  const { theme } = useTheme();
  const label = useUserManagementText();
  const workspace = getWorkspaceStyles(theme);
  const { open, form, saving, close, change, submit } = createUser;
  return (
    <EnterpriseModal theme={theme} open={open} onClose={() => !saving && close()} className="max-w-4xl">
      <div className={clsx('max-h-[88vh] overflow-hidden rounded-[inherit]', workspace.modal)}>
        <UserDialogHeader>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <UserAvatar
                displayName={`${form.name} ${form.surname}`.trim() || form.username || label('newUser')}
                username={form.username || undefined}
                size="lg"
                roundedClassName="rounded-lg"
                isDark={theme === 'dark'}
                className="h-14 w-14"
              />
              <div className="min-w-0">
                <p className={clsx('text-lg font-semibold', workspace.textPrimary)}>{label('createNewUser')}</p>
                <p className={clsx('mt-1 text-sm', workspace.textSecondary)}>{label('recordCreatedUsersUser')}</p>
              </div>
            </div>
            <EnterpriseStatusBadge theme={theme} tone="info" dot>
              {label('requiredFields')}
            </EnterpriseStatusBadge>
          </div>
        </UserDialogHeader>
        <div className="grid max-h-[calc(88vh-138px)] overflow-y-auto lg:grid-cols-[280px_minmax(0,1fr)]">
          <UserDialogAside>
            <div className={clsx('rounded-xl border p-4', workspace.surfaceMuted, workspace.border)}>
              <p className={clsx('text-[11px] font-semibold uppercase tracking-[0.18em]', workspace.textMuted)}>
                {label('accessPolicy')}
              </p>
              <p className={clsx('mt-3 text-sm leading-6', workspace.textSecondary)}>
                {label('userCreatedActiveMarked')}
              </p>
              <div className="mt-4 space-y-2">
                <EnterpriseStatusBadge theme={theme} tone="success" dot>
                  {label('active')}
                </EnterpriseStatusBadge>
                <EnterpriseStatusBadge theme={theme} tone="info" dot>
                  {label('verified')}
                </EnterpriseStatusBadge>
              </div>
            </div>
            <div className={clsx('mt-4 rounded-xl border p-4', workspace.surfaceMuted, workspace.border)}>
              <p className={clsx('text-[11px] font-semibold uppercase tracking-[0.18em]', workspace.textMuted)}>
                {label('directory')}
              </p>
              <p className={clsx('mt-2 truncate text-sm font-semibold', workspace.textPrimary)}>
                {form.username || '-'}
              </p>
              <p className={clsx('mt-1 truncate text-xs', workspace.textSecondary)}>{form.mail || '-'}</p>
            </div>
          </UserDialogAside>
          <div className="space-y-5 p-5">
            <UserDialogSection title={label('identity')}>
              {IDENTITY_FIELDS.map(key => (
                <UserTextField
                  key={key}
                  label={label(FIELD_LABEL_KEYS[key])}
                  required
                  value={form[key]}
                  onChange={value => change({ [key]: value })}
                />
              ))}
            </UserDialogSection>
            <UserDialogSection title={label('contactProfile')}>
              <UserTextField label={label('phone')} value={form.phone} onChange={phone => change({ phone })} />
              <UserTextField
                label={label('location')}
                value={form.location}
                onChange={location => change({ location })}
              />
              <UserField label={label('description')} className="md:col-span-2">
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={event => change({ description: event.target.value })}
                  className={clsx('w-full rounded-xl border px-3.5 py-3 text-sm outline-none', workspace.input)}
                />
              </UserField>
            </UserDialogSection>
          </div>
        </div>
        <UserDialogFooter
          submitLabel={label(saving ? 'creating' : 'create')}
          saving={saving}
          onCancel={close}
          onSubmit={() => void submit()}
        />
      </div>
    </EnterpriseModal>
  );
}
