import clsx from 'clsx';
import { EnterpriseModal } from '@/components/layout/EnterpriseShell';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import type { ResetPasswordRequest } from '../hooks/useUserForms';
import { useUserManagementText } from '../hooks/useUserManagementText';
import { UserDialogFooter } from './UserDialogParts';

export function ResetPasswordDialog({ resetPassword }: { resetPassword: ResetPasswordRequest }) {
  const { theme } = useTheme();
  const label = useUserManagementText();
  const workspace = getWorkspaceStyles(theme);
  const { user, saving, close, submit } = resetPassword;
  if (!user) return null;
  return (
    <EnterpriseModal theme={theme} open onClose={() => !saving && close()} className="max-w-xl">
      <div className={clsx('border-b px-5 py-4', workspace.border)}>
        <div className="flex items-start gap-4">
          <div
            className={clsx(
              'flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border text-sm font-semibold tracking-[0.18em]',
              theme === 'dark'
                ? 'border-rose-500/20 bg-rose-500/10 text-rose-200'
                : 'border-rose-200 bg-rose-50 text-rose-600',
            )}
          >
            R
          </div>
          <div className="min-w-0">
            <p className={clsx('text-lg font-semibold', workspace.textPrimary)}>{label('passwordReset')}</p>
            <p className={clsx('mt-1 text-sm', workspace.textSecondary)}>{label('usersPasswordWillReset')}</p>
          </div>
        </div>
      </div>
      <div className="space-y-4 p-5">
        <div className={clsx('rounded-xl border px-4 py-4', workspace.surfaceMuted, workspace.border)}>
          <p className={clsx('text-sm font-semibold', workspace.textPrimary)}>
            {user.name} {user.surname}
          </p>
          <p className={clsx('mt-1 text-sm', workspace.textSecondary)}>
            @{user.username} · {user.mail}
          </p>
        </div>
        <p className={clsx('text-sm', workspace.textSecondary)}>{label('doWantGenerateNew')}</p>
      </div>
      <UserDialogFooter
        tone="danger"
        submitLabel={label(saving ? 'resetting' : 'resetPassword')}
        saving={saving}
        onCancel={close}
        onSubmit={() => void submit()}
      />
    </EnterpriseModal>
  );
}
