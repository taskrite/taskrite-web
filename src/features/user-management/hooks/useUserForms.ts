import React from 'react';
import { useI18n } from '@/context/LanguageContext';
import { useNotification } from '@/context/NotificationContext';
import { getApiErrorMessage } from '@/lib/api/apiErrors';
import {
  createUser,
  resetUserPassword,
  updateUser,
  type CreatedUser,
  type DirectoryUser,
  type NewUser,
  type UserUpdate,
} from '../api/userManagementApi';
import { useUserManagementText } from './useUserManagementText';

const EMPTY_USER: NewUser = {
  username: '',
  mail: '',
  name: '',
  surname: '',
  phone: '',
  location: '',
  description: '',
};

/** Reports a failed request to the user and tells whether one is running. */
function useReportedRequest() {
  const { locale } = useI18n();
  const { addNotification } = useNotification();
  const [running, setRunning] = React.useState(false);
  const run = async (request: () => Promise<void>) => {
    try {
      setRunning(true);
      await request();
    } catch (error) {
      addNotification(getApiErrorMessage(error, { locale, operation: 'product.manage' }), 'error');
    } finally {
      setRunning(false);
    }
  };
  return { running, run };
}

/** Closing keeps what was typed; only a created user empties the form. */
export function useCreateUser(reloadUsers: () => Promise<void>) {
  const label = useUserManagementText();
  const { addNotification } = useNotification();
  const { running, run } = useReportedRequest();
  const [open, setOpen] = React.useState(false);
  const [form, setForm] = React.useState(EMPTY_USER);
  const [result, setResult] = React.useState<CreatedUser | null>(null);

  const submit = async () => {
    if (!form.username.trim() || !form.mail.trim() || !form.name.trim() || !form.surname.trim()) {
      addNotification(label('usernameEmailNameSurname'), 'error');
      return;
    }
    await run(async () => {
      setResult(await createUser(form));
      setOpen(false);
      setForm(EMPTY_USER);
      addNotification(label('userCreated'), 'success');
      await reloadUsers();
    });
  };

  return {
    open,
    form,
    saving: running,
    result,
    start: () => setOpen(true),
    close: () => setOpen(false),
    change: (patch: Partial<NewUser>) => setForm(current => ({ ...current, ...patch })),
    submit,
  };
}

export function useEditUser(reloadUsers: () => Promise<void>) {
  const label = useUserManagementText();
  const { addNotification } = useNotification();
  const { running, run } = useReportedRequest();
  /** The edited user with the changes made so far; null while the dialog is closed. */
  const [user, setUser] = React.useState<DirectoryUser | null>(null);

  const submit = async () => {
    if (!user) return;
    if (!user.mail.trim() || !user.name.trim() || !user.surname.trim()) {
      addNotification(label('usernameEmailNameSurname'), 'error');
      return;
    }
    await run(async () => {
      await updateUser(user.id, user);
      setUser(null);
      addNotification(label('userUpdated'), 'success');
      await reloadUsers();
    });
  };

  return {
    user,
    saving: running,
    start: setUser,
    close: () => setUser(null),
    change: (patch: Partial<UserUpdate>) => setUser(current => current && { ...current, ...patch }),
    submit,
  };
}

export function useResetUserPassword() {
  const label = useUserManagementText();
  const { addNotification } = useNotification();
  const { running, run } = useReportedRequest();
  const [user, setUser] = React.useState<DirectoryUser | null>(null);

  const submit = async () => {
    if (!user) return;
    await run(async () => {
      const message = await resetUserPassword(user.id);
      setUser(null);
      addNotification(message || label('newPasswordWasSent'), 'success');
    });
  };

  return { user, saving: running, start: setUser, close: () => setUser(null), submit };
}

export type CreateUserForm = ReturnType<typeof useCreateUser>;
export type EditUserForm = ReturnType<typeof useEditUser>;
export type ResetPasswordRequest = ReturnType<typeof useResetUserPassword>;
