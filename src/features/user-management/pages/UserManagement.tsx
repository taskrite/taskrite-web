import React from 'react';
import clsx from 'clsx';
import { EnterpriseCard } from '@/components/layout/EnterpriseShell';
import { useTheme } from '@/context/ThemeContext';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { CreateUserDialog } from '../components/CreateUserDialog';
import { EditUserDialog } from '../components/EditUserDialog';
import { ResetPasswordDialog } from '../components/ResetPasswordDialog';
import { UserDirectoryTable } from '../components/UserDirectoryTable';
import { UserManagementHeader } from '../components/UserManagementHeader';
import { useUserDirectory } from '../hooks/useUserDirectory';
import { useCreateUser, useEditUser, useResetUserPassword } from '../hooks/useUserForms';
import { useUserManagementText } from '../hooks/useUserManagementText';

function UserManagement() {
  const { theme } = useTheme();
  const label = useUserManagementText();
  const workspace = getWorkspaceStyles(theme);
  const directory = useUserDirectory();
  const createUser = useCreateUser(directory.reload);
  const editUser = useEditUser(directory.reload);
  const resetPassword = useResetUserPassword();
  const created = createUser.result?.createdUser;

  return (
    <div className={clsx('min-h-full px-4 py-5 sm:px-6 lg:px-8 lg:py-6', workspace.pageBg)}>
      <UserManagementHeader
        matchCount={directory.matchCount}
        activeCount={directory.activeCount}
        pendingCount={directory.pendingCount}
        onCreate={createUser.start}
      />

      {created && (
        <EnterpriseCard theme={theme} className={clsx('mb-5 border', workspace.surface)}>
          <div className="p-5">
            <p className={clsx('text-sm font-semibold', workspace.textPrimary)}>
              {created.name} {created.surname}
            </p>
            <p className={clsx('mt-1 text-sm', workspace.textSecondary)}>{label('userCannotLogUntil')}</p>
          </div>
        </EnterpriseCard>
      )}

      <UserDirectoryTable directory={directory} onEdit={editUser.start} onResetPassword={resetPassword.start} />
      <CreateUserDialog createUser={createUser} />
      <EditUserDialog editUser={editUser} />
      <ResetPasswordDialog resetPassword={resetPassword} />
    </div>
  );
}

export default UserManagement;
