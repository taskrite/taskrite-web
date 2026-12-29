import { AuthLayout, AuthPageHeader } from '../components/AuthLayout';
import { useI18n } from '@/context/LanguageContext';
import { authErrorMessage } from '../utils/authErrorMessage';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import API_URLS from '@/config/apiConfig';
import { InlineAlert, PasswordInput, RequiredMark, Spinner, authClassNames } from '../components/AuthComponents';
import { useAuth } from '@/context/AuthContext';
import { useAuthAttempt } from '../hooks/useAuthAttempt';
import { useErrorFocus } from '../hooks/useErrorFocus';

type InviteDetails = {
  email: string;
  invitedUserName: string;
  invitedBy: string;
  productName: string;
  roleName: string;
  userExists: boolean;
};

const AcceptInvite = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() || '';
  const { authStatus, user } = useAuth();
  return <InvitationForm key={JSON.stringify([token, authStatus, user?.userId])} token={token} />;
};

const InvitationForm = ({ token }: { token: string }) => {
  const { t: authT, locale } = useI18n();
  const { authStatus, user } = useAuth();
  const navigate = useNavigate();
  const attempt = useAuthAttempt(token);
  const [details, setDetails] = useState<InviteDetails | null>(null);
  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const alertRef = useErrorFocus(error);
  const canUseExistingAccount =
    authStatus === 'authenticated' &&
    !!user?.email &&
    user.email.trim().toLowerCase() === details?.email?.trim().toLowerCase();

  useEffect(() => {
    if (!token) {
      setError(authT('authUi.invitationTokenIsMissing'));
      setLoading(false);
      return;
    }

    let cancelled = false;
    const loadInvite = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch(API_URLS.invitationLookup(token));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(authErrorMessage(locale, data.message, authT('authUi.invitationCouldNotBeFound')));
        }
        if (cancelled) return;
        setDetails(data);
        setName(data.invitedUserName || '');
        setUsername((data.email || '').split('@')[0] || '');
      } catch (err) {
        if (!cancelled)
          setError(
            authErrorMessage(
              locale,
              err instanceof Error ? err.message : undefined,
              authT('authUi.invitationCouldNotBeFound'),
            ),
          );
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadInvite();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per token; a language switch must not reload the invitation
  }, [token]);

  useEffect(() => {
    if (canUseExistingAccount && details?.userExists) {
      navigate('/crm/products', { replace: true });
    }
  }, [canUseExistingAccount, details?.userExists, navigate]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (submitting || success || !details || details.userExists || authStatus !== 'unauthenticated') return;

    setError('');
    setSuccess('');
    if (!name.trim() || !username.trim() || !password) {
      setError(authT('authUi.firstNameUsernameAndPasswordAreRequired'));
      return;
    }
    if (password.length < 8) {
      setError(authT('authUi.passwordMustBeAtLeast8Characters'));
      return;
    }

    await attempt.post({
      url: API_URLS.invitationAcceptByToken,
      body: {
        token,
        name: name.trim(),
        surname: surname.trim(),
        username: username.trim(),
        password,
      },
      setLoading: setSubmitting,
      onAnswer: (response, data) => {
        if (!response.ok || data.success !== true) {
          setError(
            response.status === 429
              ? authT('authUi.authRateLimited')
              : authErrorMessage(locale, data.message, authT('authUi.invitationCouldNotBeAccepted')),
          );
          return;
        }
        setSuccess(authT('authUi.yourAccountWasCreatedAndTheProductInvitationWasAccepted'));
        setPassword('');
        setShowPassword(false);
      },
      onConnectionError: () => setError(authT('authUi.couldNotConnectToTheServerPleaseTryAgain')),
    });
  };

  return (
    <AuthLayout>
      {loading ? (
        <div className="flex min-h-48 items-center justify-center text-slate-200">
          <Spinner label={authT('authUi.loadingInvitation')} />
          <span className="ml-2">{authT('authUi.loadingInvitationAlternate')}</span>
        </div>
      ) : (
        <div className="auth-flow">
          <AuthPageHeader
            title={authT('authUi.acceptProductInvitation')}
            description={
              details
                ? authT('authUi.invitedToProduct', {
                    name: details.invitedBy || authT('authUi.aTaskriteAdmin'),
                    product: details.productName,
                  })
                : authT('authUi.reviewYourInvitationDetails')
            }
          />

          {details && (
            <div className="auth-invitation-summary">
              <div className="font-semibold text-white">{details.productName}</div>
              <div className="mt-1 text-xs text-slate-300">{details.email}</div>
              <div className="mt-2 inline-flex rounded-full border border-blue-400/30 bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-200">
                {details.roleName}
              </div>
            </div>
          )}

          {error && (
            <InlineAlert id="accept-invite-error" ref={alertRef}>
              {authErrorMessage(locale, error, error)}
            </InlineAlert>
          )}
          {!error && success && (
            <InlineAlert tone="success" className="min-h-0">
              {authErrorMessage(locale, success, success)}
            </InlineAlert>
          )}

          {success ? (
            <Link to="/login" className={authClassNames.button}>
              {authT('authUi.continueToSignIn')}
            </Link>
          ) : details && (details.userExists || authStatus === 'authenticated') ? (
            <div className="flex flex-col gap-4">
              <p className="text-sm leading-6 text-slate-300">
                {authT(
                  authStatus === 'authenticated' && !canUseExistingAccount
                    ? 'authUi.inviteUseMatchingAccount'
                    : 'authUi.thisEmailAlreadyHasATaskriteAccountSignInWith',
                )}{' '}
              </p>
              <Link to={authStatus === 'authenticated' ? '/crm/products' : '/login'} className={authClassNames.button}>
                {authT(authStatus === 'authenticated' ? 'sidebar.productManagement' : 'authUi.signIn')}{' '}
              </Link>
            </div>
          ) : details && authStatus === 'unauthenticated' ? (
            <form aria-busy={submitting} onSubmit={handleSubmit} className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  id="invite-name"
                  label={authT('authUi.firstName')}
                  value={name}
                  onChange={setName}
                  autoComplete="given-name"
                  required
                />
                <Field
                  id="invite-surname"
                  label={authT('authUi.lastName')}
                  value={surname}
                  onChange={setSurname}
                  autoComplete="family-name"
                />
              </div>
              <Field
                id="invite-username"
                label={authT('authUi.username')}
                value={username}
                onChange={setUsername}
                autoComplete="username"
                required
              />
              <div>
                <label htmlFor="invite-password" className={`${authClassNames.label} mb-2`}>
                  {authT('authUi.password')} <RequiredMark />
                </label>
                <PasswordInput
                  id="invite-password"
                  name="password"
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  placeholder={authT('authUi.atLeast8Characters')}
                  autoComplete="new-password"
                  showPassword={showPassword}
                  onToggle={() => setShowPassword(current => !current)}
                />
              </div>
              <button type="submit" disabled={submitting} className={authClassNames.button}>
                {submitting ? (
                  <>
                    <Spinner label={authT('authUi.creatingAccount')} />
                    {authT('authUi.creatingAccountAlternate')}{' '}
                  </>
                ) : (
                  authT('authUi.createAccountAndAccept')
                )}
              </button>
            </form>
          ) : null}
        </div>
      )}
    </AuthLayout>
  );
};

const Field = ({
  id,
  label,
  value,
  onChange,
  autoComplete,
  required = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  required?: boolean;
}) => (
  <div>
    <label htmlFor={id} className={`${authClassNames.label} mb-2`}>
      {label} {required && <RequiredMark />}
    </label>
    <input
      id={id}
      name={id}
      type="text"
      value={value}
      onChange={event => onChange(event.target.value)}
      autoComplete={autoComplete}
      aria-required={required || undefined}
      className={authClassNames.input}
    />
  </div>
);

export default AcceptInvite;
