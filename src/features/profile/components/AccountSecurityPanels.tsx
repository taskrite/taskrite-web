import React from 'react';
import { translate } from '@/i18n';
import { getWorkspaceStyles } from '@/design-system/workspaceStyles';
import { formatBusinessDateTime } from '@/lib/format/businessTime';
import { ConfirmationDialog } from '@/components/ui/ConfirmationDialog';
import {
  AccountSecurityError,
  changeOwnPassword,
  fetchAccountSessions,
  revokeAccountSession,
  revokeOtherAccountSessions,
  type AccountSession,
} from '../api/accountSecurityApi';
import { Section, type ThemeMode } from './ProfileSection';

const MIN_LENGTH = 8;
const MAX_LENGTH = 128;

function errorText(locale: string, error: unknown) {
  if (error instanceof AccountSecurityError) {
    if (error.status === 429)
      return error.retryAfter
        ? translate(locale, 'ui.accountSecurity.tooManyAttemptsWait', { seconds: error.retryAfter })
        : translate(locale, 'ui.accountSecurity.tooManyAttempts');
    if (error.status === 409) return translate(locale, 'ui.accountSecurity.changedMeanwhile');
    if (error.status === 404) return translate(locale, 'ui.accountSecurity.sessionGone');
  }
  return translate(locale, 'ui.accountSecurity.genericError');
}

/** Change the own password. Success signs the person out everywhere (server side), so `onChanged` signs out here. */
export function ChangePasswordPanel({
  theme,
  locale,
  onChanged,
}: {
  theme: ThemeMode;
  locale: string;
  onChanged: () => void;
}) {
  const workspace = getWorkspaceStyles(theme);
  const [form, setForm] = React.useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [error, setError] = React.useState<{ field?: keyof typeof form; message: string } | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [done, setDone] = React.useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    if (!form.currentPassword)
      return setError({ field: 'currentPassword', message: translate(locale, 'ui.accountSecurity.currentRequired') });
    if (form.newPassword.length < MIN_LENGTH)
      return setError({
        field: 'newPassword',
        message: translate(locale, 'ui.accountSecurity.tooShort', { count: MIN_LENGTH }),
      });
    if (form.newPassword.length > MAX_LENGTH)
      return setError({
        field: 'newPassword',
        message: translate(locale, 'ui.accountSecurity.tooLong', { count: MAX_LENGTH }),
      });
    if (form.newPassword === form.currentPassword)
      return setError({ field: 'newPassword', message: translate(locale, 'ui.accountSecurity.sameAsCurrent') });
    if (form.newPassword !== form.confirmPassword)
      return setError({ field: 'confirmPassword', message: translate(locale, 'ui.accountSecurity.mismatch') });
    setError(null);
    setSaving(true);
    try {
      await changeOwnPassword(form);
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setDone(true);
    } catch (failure) {
      // A 400 after the client checks above means the current password was not accepted.
      setError(
        failure instanceof AccountSecurityError && failure.status === 400
          ? { field: 'currentPassword', message: translate(locale, 'ui.accountSecurity.currentWrong') }
          : { message: errorText(locale, failure) },
      );
    } finally {
      setSaving(false);
    }
  };

  const input = (field: keyof typeof form, label: string, autoComplete: string, hint?: string) => {
    const id = `account-security-${field}`;
    const invalid = error?.field === field;
    return (
      <label htmlFor={id} className="block">
        <span className={`mb-1.5 block text-sm font-medium ${workspace.textPrimary}`}>{label}</span>
        <input
          id={id}
          type="password"
          autoComplete={autoComplete}
          value={form[field]}
          maxLength={MAX_LENGTH}
          disabled={saving}
          aria-invalid={invalid || undefined}
          aria-describedby={invalid ? 'account-security-error' : hint ? `${id}-hint` : undefined}
          onChange={event => {
            setForm(current => ({ ...current, [field]: event.target.value }));
            if (error) setError(null);
          }}
          className={`h-10 w-full rounded-md border px-3 text-sm outline-none ${workspace.input} ${invalid ? '!border-rose-400' : ''}`}
        />
        {hint ? (
          <span id={`${id}-hint`} className={`mt-1 block text-xs ${workspace.textMuted}`}>
            {hint}
          </span>
        ) : null}
      </label>
    );
  };

  if (done) {
    return (
      <Section theme={theme} title={translate(locale, 'ui.accountSecurity.changePassword')}>
        <div role="status" className="space-y-3">
          <p className="text-sm text-emerald-700 dark:text-emerald-300">
            {translate(locale, 'ui.accountSecurity.changedSignedOut')}
          </p>
          <button
            type="button"
            onClick={onChanged}
            className="tr-button-primary rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            {translate(locale, 'ui.accountSecurity.signInAgain')}
          </button>
        </div>
      </Section>
    );
  }

  return (
    <Section
      theme={theme}
      title={translate(locale, 'ui.accountSecurity.changePassword')}
      subtitle={translate(locale, 'ui.accountSecurity.changePasswordDescription')}
    >
      <form onSubmit={submit} className="grid gap-3" noValidate>
        {input('currentPassword', translate(locale, 'ui.accountSecurity.currentPassword'), 'current-password')}
        {input(
          'newPassword',
          translate(locale, 'ui.accountSecurity.newPassword'),
          'new-password',
          translate(locale, 'ui.accountSecurity.passwordRule', { count: MIN_LENGTH }),
        )}
        {input('confirmPassword', translate(locale, 'ui.accountSecurity.confirmPassword'), 'new-password')}
        {error ? (
          <p id="account-security-error" role="alert" className="text-sm text-rose-600 dark:text-rose-300">
            {error.message}
          </p>
        ) : null}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="tr-button-primary rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? translate(locale, 'ui.accountSecurity.saving')
              : translate(locale, 'ui.accountSecurity.updatePassword')}
          </button>
        </div>
      </form>
    </Section>
  );
}

/** Signed-in sessions of the current user, with sign-out for a single other session or all other sessions. */
export function SessionsPanel({ theme, locale }: { theme: ThemeMode; locale: string }) {
  const workspace = getWorkspaceStyles(theme);
  const [sessions, setSessions] = React.useState<AccountSession[] | null>(null);
  const [loadError, setLoadError] = React.useState(false);
  const [busy, setBusy] = React.useState<string | null>(null);
  const [message, setMessage] = React.useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [confirmOthers, setConfirmOthers] = React.useState(false);

  const load = React.useCallback(async (signal?: AbortSignal) => {
    setLoadError(false);
    try {
      const list = await fetchAccountSessions(signal);
      if (!signal?.aborted) setSessions(list);
    } catch {
      if (!signal?.aborted) {
        setLoadError(true);
        setSessions(current => current ?? []);
      }
    }
  }, []);
  React.useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const others = (sessions ?? []).filter(session => !session.isCurrent);
  const formatTime = (value: string) => (value ? formatBusinessDateTime(value, locale) : '—');

  const revoke = async (session: AccountSession) => {
    setBusy(session.id);
    setMessage(null);
    try {
      await revokeAccountSession(session.id);
      setMessage({ tone: 'ok', text: translate(locale, 'ui.accountSecurity.sessionSignedOut') });
      await load();
    } catch (error) {
      setMessage({ tone: 'error', text: errorText(locale, error) });
      await load();
    } finally {
      setBusy(null);
    }
  };
  const revokeOthers = async () => {
    setConfirmOthers(false);
    setBusy('others');
    setMessage(null);
    try {
      const count = await revokeOtherAccountSessions();
      setMessage({ tone: 'ok', text: translate(locale, 'ui.accountSecurity.otherSessionsSignedOut', { count }) });
      await load();
    } catch (error) {
      setMessage({ tone: 'error', text: errorText(locale, error) });
    } finally {
      setBusy(null);
    }
  };

  return (
    <Section
      theme={theme}
      title={translate(locale, 'ui.accountSecurity.sessions')}
      subtitle={translate(locale, 'ui.accountSecurity.sessionsDescription')}
      action={
        others.length > 0 ? (
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => setConfirmOthers(true)}
            className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${workspace.buttonSecondary} disabled:opacity-50`}
          >
            {translate(locale, 'ui.accountSecurity.signOutOthers')}
          </button>
        ) : undefined
      }
    >
      {sessions === null ? (
        <p role="status" className={`text-sm ${workspace.textMuted}`}>
          {translate(locale, 'ui.accountSecurity.loadingSessions')}
        </p>
      ) : (
        <ul
          className="divide-y divide-slate-200 dark:divide-slate-800"
          aria-label={translate(locale, 'ui.accountSecurity.sessions')}
        >
          {sessions.map(session => (
            <li
              key={session.id}
              className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className={`text-sm font-medium ${workspace.textPrimary}`}>
                  {session.isCurrent
                    ? translate(locale, 'ui.accountSecurity.thisDevice')
                    : translate(locale, 'ui.accountSecurity.otherDevice')}
                  {session.isCurrent ? (
                    <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                      {translate(locale, 'ui.accountSecurity.current')}
                    </span>
                  ) : null}
                </p>
                <p className={`mt-0.5 text-xs ${workspace.textMuted}`}>
                  {translate(locale, 'ui.accountSecurity.sessionMeta', {
                    signedIn: formatTime(session.signedInAt),
                    active: formatTime(session.lastActiveAt),
                    ip: session.ipAddress || '—',
                  })}
                </p>
              </div>
              {!session.isCurrent ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => void revoke(session)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-semibold ${workspace.buttonSecondary} disabled:opacity-50`}
                >
                  {busy === session.id
                    ? translate(locale, 'ui.accountSecurity.signingOut')
                    : translate(locale, 'ui.accountSecurity.signOutSession')}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {loadError ? (
        <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-300">
          {translate(locale, 'ui.accountSecurity.sessionsLoadError')}
        </p>
      ) : null}
      {message ? (
        <p
          role="status"
          className={`mt-3 text-sm ${message.tone === 'ok' ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'}`}
        >
          {message.text}
        </p>
      ) : null}
      <ConfirmationDialog
        open={confirmOthers}
        theme={theme}
        title={translate(locale, 'ui.accountSecurity.signOutOthersTitle')}
        description={translate(locale, 'ui.accountSecurity.signOutOthersDescription', { count: others.length })}
        confirmLabel={translate(locale, 'ui.accountSecurity.signOutOthers')}
        onCancel={() => setConfirmOthers(false)}
        onConfirm={revokeOthers}
      />
    </Section>
  );
}
