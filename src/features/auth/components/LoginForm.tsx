import React from 'react';
import { Link } from 'react-router-dom';
import { isSaaSDeployment } from '@/config/deployment';
import { useI18n } from '@/context/LanguageContext';
import { isFieldError } from '../utils/rateLimitMessage';
import { authClassNames, InlineAlert, PasswordInput, Spinner } from './AuthComponents';
import { AuthPageHeader, AuthSecondaryNavigation } from './AuthLayout';

export const LoginForm = ({
  username,
  password,
  error,
  isCapsLockOn,
  showPassword,
  loading,
  usernameInputRef,
  errorRef,
  onUsernameChange,
  onPasswordChange,
  onSubmit,
  onTogglePassword,
  onCapsLockChange,
  onForgotPassword,
  notice = '',
}: {
  notice?: string;
  username: string;
  password: string;
  error: string;
  isCapsLockOn: boolean;
  showPassword: boolean;
  loading: boolean;
  usernameInputRef: React.RefObject<HTMLInputElement | null>;
  errorRef: React.RefObject<HTMLDivElement | null>;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onSubmit: (event: React.FormEvent) => void;
  onTogglePassword: () => void;
  onCapsLockChange: (value: boolean) => void;
  onForgotPassword: () => void;
}) => {
  const { t: authT } = useI18n();

  const loginErrorId = error ? 'login-error' : undefined;
  const capsLockId = isCapsLockOn ? 'password-capslock' : undefined;
  const passwordDescribedBy = [loginErrorId, capsLockId].filter(Boolean).join(' ') || undefined;

  return (
    <form onSubmit={onSubmit} aria-busy={loading} className="auth-flow auth-fade-in">
      <AuthPageHeader title={authT('authUi.welcomeBack')} description={authT('authUi.signInToYourTaskriteWorkspace')} />
      {notice && !error && <InlineAlert tone="success">{notice}</InlineAlert>}

      <div className="auth-fields">
        <div>
          <label htmlFor="login-username" className={`${authClassNames.label} mb-2`}>
            {authT('authUi.username')}{' '}
          </label>
          <input
            id="login-username"
            ref={usernameInputRef}
            name="username"
            type="text"
            autoComplete="username"
            readOnly={loading}
            autoCapitalize="none"
            spellCheck={false}
            placeholder={authT('authUi.enterYourUsername')}
            value={username}
            onChange={event => onUsernameChange(event.target.value)}
            aria-invalid={isFieldError(error) || undefined}
            aria-describedby={loginErrorId}
            className={authClassNames.input}
            autoFocus
          />
        </div>

        <div>
          <div className="auth-password-label">
            <label htmlFor="login-password" className={authClassNames.label}>
              {authT('authUi.password')}{' '}
            </label>
          </div>
          <PasswordInput
            id="login-password"
            name="password"
            value={password}
            onChange={event => onPasswordChange(event.target.value)}
            onKeyUp={event => onCapsLockChange(event.getModifierState('CapsLock'))}
            onKeyDown={event => onCapsLockChange(event.getModifierState('CapsLock'))}
            placeholder={authT('authUi.enterYourPassword')}
            autoComplete="current-password"
            readOnly={loading}
            showPassword={showPassword}
            onToggle={onTogglePassword}
            describedBy={passwordDescribedBy}
            invalid={isFieldError(error)}
          />
          {isCapsLockOn && (
            <p id="password-capslock" className="mt-2 text-xs font-medium text-amber-200">
              {authT('authUi.capsLockIsOn')}{' '}
            </p>
          )}
        </div>
      </div>

      <div className="auth-actions">
        <div className="auth-feedback-space">
          {error && (
            <InlineAlert id="login-error" ref={errorRef}>
              {error}
            </InlineAlert>
          )}
        </div>

        <button className={authClassNames.button} type="submit" disabled={loading}>
          {loading ? (
            <>
              <Spinner label={authT('authUi.signingIn')} />
              {authT('authUi.signingInAlternate')}{' '}
            </>
          ) : (
            authT('authUi.signIn')
          )}
        </button>

        <button
          type="button"
          onClick={onForgotPassword}
          className={`${authClassNames.secondaryButton} auth-forgot-password`}
        >
          {authT('authUi.forgotPassword')}
        </button>
      </div>

      {isSaaSDeployment && (
        <AuthSecondaryNavigation>
          {authT('authUi.doNotHaveAnAccount')}{' '}
          <Link to="/register" className="font-semibold text-blue-300 hover:text-blue-200 hover:underline">
            {authT('authUi.createAWorkspace')}{' '}
          </Link>
        </AuthSecondaryNavigation>
      )}
    </form>
  );
};
